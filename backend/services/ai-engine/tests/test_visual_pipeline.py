import importlib.util,io,json,tempfile,unittest,sys
from pathlib import Path
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT));sys.path.insert(0,str(ROOT/'training/visual'))
from prepare_dataset import prepare
from src.visual.engine import VisualEngine
class VisualPipelineTests(unittest.TestCase):
    def test_audit_preserves_originals_deduplicates_and_quarantines(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)/'data';root.mkdir();(root/'a').mkdir();(root/'b').mkdir()
            for relative,color in [('one.jpg','red'),('a/collision.jpg','blue'),('b/collision.jpg','green')]:
                im=Image.new('RGB',(128,128),color);ImageDraw.Draw(im).rectangle((30,20,70,90),fill='white');im.save(root/relative)
            (root/'copy.jpg').write_bytes((root/'one.jpg').read_bytes())
            (root/'metadata.csv').write_text('image_file,event_name,description\none.jpg,Test asset,Technical test\ncopy.jpg,,Same bytes\nmissing.jpg,,Missing\ncollision.jpg,,Ambiguous\n',encoding='utf-8')
            before=(root/'metadata.csv').read_bytes();report=prepare(root,Path(folder)/'out')
            self.assertEqual(report['unique_resolved_images'],1);self.assertEqual({e['reason'] for e in report['errors']},{'MISSING_IMAGE','AMBIGUOUS_PATH'});self.assertEqual(before,(root/'metadata.csv').read_bytes())
            row=json.loads((Path(folder)/'out/manifest.json').read_text())['records'][0]
            self.assertEqual(len(row['provenance']),2);self.assertFalse(row['metadata_verified']);self.assertEqual(row['curriculum'],[])
    def test_split_never_separates_near_duplicates(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)/'data';root.mkdir();lines=['image_file,event_name,description']
            for i in range(20):
                im=Image.new('RGB',(128,128),'white');d=ImageDraw.Draw(im)
                for j in range(10):d.rectangle(((i*7+j*13)%110,j*11,(i*7+j*13)%110+10,j*11+7),fill=(i*11,j*20,70))
                im.save(root/f'{i}.jpg');lines.append(f'{i}.jpg,Asset {i},Technical')
            (root/'metadata.csv').write_text('\n'.join(lines))
            prepare(root,Path(folder)/'out');rows=json.loads((Path(folder)/'out/manifest.json').read_text())['records'];groups={}
            for row in rows:groups.setdefault(row['group_id'],set()).add(row['split'])
            self.assertTrue(all(len(x)==1 for x in groups.values()))
    def test_fixed_resolution_encoder_contrastive_backward(self):
        import torch
        from transformers import SiglipVisionConfig,SiglipVisionModel
        from train_visual import features,contrastive
        config=SiglipVisionConfig(hidden_size=32,intermediate_size=64,num_hidden_layers=2,num_attention_heads=4,image_size=32,patch_size=16)
        model=SiglipVisionModel(config)
        self.assertTrue(all(not name.startswith('text_model') for name in model.state_dict()))
        left=features(model,torch.randn(3,3,32,32));right=features(model,torch.randn(3,3,32,32))
        loss=contrastive(left,right,['same','same','different']);loss.backward()
        self.assertTrue(torch.isfinite(loss));self.assertEqual(left.shape,(3,32));self.assertTrue(torch.allclose(left.norm(dim=1),torch.ones(3),atol=1e-5))
        self.assertTrue(any(p.grad is not None and torch.isfinite(p.grad).all() for p in model.vision_model.parameters()))
    def test_contrastive_is_fp32_inside_mixed_precision_and_has_finite_gradients(self):
        import torch
        from train_visual import contrastive
        for dtype in (torch.float16,torch.bfloat16):
            with self.subTest(dtype=dtype):
                torch.manual_seed(2026)
                left=torch.randn(4,32,requires_grad=True)
                right=torch.randn(4,32,requires_grad=True)
                a=torch.nn.functional.normalize(left,dim=-1)
                b=torch.nn.functional.normalize(right,dim=-1)
                groups=['duplicate','duplicate','other','last']
                expected=contrastive(a,b,groups)
                with torch.autocast(device_type='cpu',dtype=dtype):
                    loss=contrastive(a,b,groups)
                self.assertEqual(loss.dtype,torch.float32)
                self.assertTrue(torch.isfinite(loss))
                self.assertTrue(torch.allclose(loss,expected,atol=1e-6))
                loss.backward()
                self.assertTrue(torch.isfinite(left.grad).all())
                self.assertTrue(torch.isfinite(right.grad).all())
    def test_retrieval_metrics_include_ood_and_rejection(self):
        from evaluate_visual import metrics
        rows=[{'asset_id':'a','rank':1,'top_correct':True,'similarity':.95,'gap':.2,'elapsed_ms':10},{'asset_id':'b','rank':3,'top_correct':False,'similarity':.7,'gap':.1,'elapsed_ms':20},{'asset_id':'','rank':None,'top_correct':False,'similarity':.3,'gap':.2,'elapsed_ms':15}]
        result=metrics(rows,.8,.05)
        self.assertEqual(result['recall_at_1'],.5);self.assertEqual(result['recall_at_5'],1.);self.assertEqual(result['ood_false_accept_rate'],0.);self.assertEqual(result['known_reject_rate'],.5);self.assertEqual(result['accepted_precision'],1.)
    def test_strict_runtime_load_and_checksum_with_vision_only_fixture(self):
        import torch,os,hashlib
        from unittest.mock import patch
        from transformers import SiglipVisionConfig,SiglipVisionModel,SiglipImageProcessor
        config=SiglipVisionConfig(hidden_size=768,intermediate_size=32,num_hidden_layers=1,num_attention_heads=12,image_size=32,patch_size=16)
        with tempfile.TemporaryDirectory() as folder,patch.dict(os.environ,{'VISUAL_MODEL_DIR':folder}):
            path=Path(folder);config.save_pretrained(path);model=SiglipVisionModel(config);torch.save(model.state_dict(),path/'best_visual_model.pt')
            metadata={'encoder_format':'SIGLIP_VISION_ONLY_V1','model_version':'UNIT_TEST_ONLY','index_version':'UNIT_TEST','architecture':'google/siglip2-base-patch16-224','embedding_dim':768,'dataset_sha256':'a'*64,'split_sha256':'b'*64,'weights_sha256':hashlib.sha256((path/'best_visual_model.pt').read_bytes()).hexdigest(),'threshold':.8,'margin':.05,'calibration':'VALIDATION_ONLY'}
            (path/'metadata.json').write_text(json.dumps(metadata))
            processor=SiglipImageProcessor(size={'height':32,'width':32})
            with patch('transformers.AutoProcessor.from_pretrained',return_value=processor):
                engine=VisualEngine();self.assertTrue(engine.info()['ready']);vector=engine.encode(Image.new('RGB',(128,128),'red'));self.assertEqual(len(vector),768);self.assertAlmostEqual(sum(x*x for x in vector),1.,places=4)
            metadata['weights_sha256']='0'*64;(path/'metadata.json').write_text(json.dumps(metadata))
            self.assertFalse(VisualEngine().info()['ready'])
    def test_missing_visual_model_has_no_fake_embedding(self):
        import os
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as folder,patch.dict(os.environ,{'VISUAL_MODEL_DIR':folder}):
            engine=VisualEngine();self.assertFalse(engine.info()['ready'])
            with self.assertRaises(RuntimeError):engine.encode(Image.new('RGB',(128,128)))
if __name__=='__main__':unittest.main()
