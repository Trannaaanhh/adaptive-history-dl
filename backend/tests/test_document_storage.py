"""Protected original storage validation; provider calls are mocked."""
import hashlib
import io
import tempfile
import time
import tracemalloc
import unittest
from unittest.mock import patch,MagicMock
from src.services import document_storage as storage

CREDS={'cloud_name':'test-cloud','api_key':'test-key','api_secret':'test-secret'}
def reference(data):
    checksum=hashlib.sha256(data).hexdigest()
    return {'cloud_name':'test-cloud','public_id':storage.PREFIX+checksum+'.txt','suffix':'.txt','sha256':checksum,'resource_type':'raw','delivery_type':'authenticated','asset_id':'test-asset'}

class DocumentStorageTests(unittest.TestCase):
    def test_reference_rejects_public_delivery(self):
        ref=reference(b'test');ref['delivery_type']='upload'
        with patch.object(storage,'credentials',return_value=CREDS):
            with self.assertRaises(storage.StorageError):storage.validate(ref,ref['sha256'])

    def test_reference_rejects_other_environment(self):
        ref=reference(b'test');ref['cloud_name']='other'
        with patch.object(storage,'credentials',return_value=CREDS):
            with self.assertRaises(storage.StorageError):storage.validate(ref,ref['sha256'])

    def test_reference_rejects_arbitrary_public_id(self):
        ref=reference(b'test');ref['public_id']='unrelated/asset'
        with patch.object(storage,'credentials',return_value=CREDS):
            with self.assertRaises(storage.StorageError):storage.validate(ref,ref['sha256'])

    def cloud(self,contents):
        response=MagicMock();response.__enter__.return_value=io.BytesIO(contents)
        opener=MagicMock();opener.open.return_value=response
        return patch('urllib.request.build_opener',return_value=opener)

    def test_original_checksum_is_verified(self):
        ref=reference(b'test')
        with patch.object(storage,'credentials',return_value=CREDS),self.cloud(b'wrong'):
            with self.assertRaises(storage.StorageError):storage.download(ref,ref['sha256'])

    def test_authenticated_original_download(self):
        ref=reference(b'test')
        with patch.object(storage,'credentials',return_value=CREDS),self.cloud(b'test'):
            self.assertEqual(storage.download(ref,ref['sha256']),b'test')

    def test_multipart_reassembly_and_checksum(self):
        parts=[reference(b'hello'),reference(b'world')];checksum=hashlib.sha256(b'helloworld').hexdigest()
        responses=[]
        for data in (b'hello',b'world'):
            response=MagicMock();response.__enter__.return_value=io.BytesIO(data);responses.append(response)
        opener=MagicMock();opener.open.side_effect=responses
        with patch.object(storage,'credentials',return_value=CREDS),patch('urllib.request.build_opener',return_value=opener):
            self.assertEqual(storage.download({'parts':parts,'sha256':checksum},checksum),b'helloworld')

    def test_nested_parts_rejected(self):
        with self.assertRaises(storage.StorageError):storage.download({'sha256':'a'*64,'parts':[{'parts':[]}]},'a'*64)

    def test_upload_rejects_corrupt_input_before_provider(self):
        with patch('cloudinary.uploader.upload') as provider:
            with self.assertRaises(storage.StorageError):storage.upload(b'text','file.pdf','a'*64)
        provider.assert_not_called()

    def test_100mb_spooled_upload_is_twenty_bounded_parts(self):
        with tempfile.TemporaryFile() as source:
            digest=hashlib.sha256()
            chunk=b'x'*storage.PART_BYTES
            for _ in range(20):source.write(chunk);digest.update(chunk)
            counts=[]
            def part(data,suffix):
                counts.append(len(data));return reference(data)
            tracemalloc.start();begin=time.perf_counter()
            with patch.object(storage,'credentials',return_value=CREDS),patch.object(storage,'_upload_part',new=part):
                ref=storage.upload_file(source,'test.pdf',digest.hexdigest(),100_000_000)
            _,peak=tracemalloc.get_traced_memory();tracemalloc.stop()
            self.assertEqual(len(ref['parts']),20)
            self.assertEqual(counts,[5_000_000]*20)
            self.assertLess(peak,16_000_000)
            print(f'100MB mocked-provider storage: {time.perf_counter()-begin:.3f}s, traced peak {peak/1e6:.2f}MB')

    def test_over_100mb_rejected_before_read_or_provider(self):
        source=MagicMock()
        with patch.object(storage,'_upload_part') as provider:
            with self.assertRaises(storage.StorageError):storage.upload_file(source,'test.pdf','a'*64,100_000_001)
        source.read.assert_not_called();provider.assert_not_called()

    def test_twenty_one_download_parts_rejected_before_network(self):
        with patch('urllib.request.build_opener') as opener:
            with self.assertRaises(storage.StorageError):storage.download({'parts':[reference(b'x')]*21,'sha256':'a'*64},'a'*64)
        opener.assert_not_called()

    def test_mid_upload_failure_does_not_return_partial_reference(self):
        data=b'x'*(storage.PART_BYTES*2+1)
        with patch.object(storage,'_upload_part',side_effect=[reference(b'x'),storage.StorageError('TEST failure')]) as provider:
            with self.assertRaises(storage.StorageError):storage.upload(data,'file.pdf',hashlib.sha256(data).hexdigest())
        self.assertEqual(provider.call_count,2)

    def test_stream_checksum_verification_without_output_buffer(self):
        data=b'x'*(storage.READ_BYTES*2+1);ref=reference(data)
        with patch.object(storage,'credentials',return_value=CREDS),self.cloud(data):
            self.assertEqual(storage.download_into(ref,ref['sha256']),len(data))

if __name__=='__main__':unittest.main()
