import type { AuthUser } from '@adaptive-history/shared-types';
import {
  HistoryMasthead,
  HistoryFooter,
  historySurface,
} from '../components/HistoryChrome';
import PublicNavigation from '../components/PublicNavigation';
import { SectionPanel } from '../components/SectionPanel';

// Mỗi chiến dịch có ảnh đầu bài (image, imageCaption) và danh sách ảnh xen giữa riêng.
// Điền URL vào url để hiển thị ảnh. Để trống thì không hiển thị khung ảnh.
// afterSection: 4 nghĩa là đặt ảnh sau mục số 4. Có thể thêm nhiều ảnh vào inlineImages.
const campaigns = [
  {
    slug: 'dien-bien-phu',
    title: 'Chiến dịch Điện Biên Phủ',
    time: '13/3 – 7/5/1954',
    location: 'Điện Biên Phủ',
    image:
      'https://special.nhandan.vn/dot-tien-cong-thu-2-Dien-Bien-Phu/assets/2vuixT4v3p/bk.1528_resize-1727x944.jpg',
    imageCaption: 'Ngày 30/3/1954 , Đợt tấn công thứ 2 vào tập đoàn cứ điểm.',
    inlineImages: [
      {
        afterSection: 4,
        url: '',
        caption: '',
      },
    ],
    introduction:
      'Chiến dịch Điện Biên Phủ là trận quyết chiến chiến lược trong cuộc kháng chiến chống thực dân Pháp, diễn ra qua ba đợt tiến công.',
    sections: [
      {
        title: 'Bối cảnh',
        text: 'Điện Biên Phủ được quân Pháp xây dựng thành một tập đoàn cứ điểm mạnh. Việc tiến công vị trí này đòi hỏi sự chuẩn bị lớn về lực lượng, hậu cần và tổ chức chiến đấu.',
      },
      {
        title: 'Mục tiêu và sự chuẩn bị',
        text: 'Mục tiêu trực tiếp là tiêu diệt tập đoàn cứ điểm Điện Biên Phủ. Để thực hiện nhiệm vụ, bộ đội phải chuẩn bị trận địa, đưa pháo vào vị trí, bảo đảm thông tin liên lạc và tổ chức vận chuyển qua địa hình miền núi. Việc chuẩn bị gắn liền với khả năng duy trì chiến đấu trong thời gian dài.',
      },
      {
        title: 'Đợt tiến công thứ nhất',
        text: 'Từ ngày 13 đến 17/3/1954, các trận đánh vào Him Lam, Độc Lập và Bản Kéo làm thay đổi hệ thống phòng ngự phía Bắc của tập đoàn cứ điểm. Đây là bước mở đầu, tạo điều kiện để bộ đội tiếp cận các vị trí bên trong.',
      },
      {
        title: 'Đợt tiến công thứ hai và thứ ba',
        text: 'Đợt thứ hai diễn ra từ ngày 30/3 đến cuối tháng 4, với nhiều trận chiến đấu quyết liệt ở khu vực phía Đông và phân khu trung tâm. Từ ngày 1/5, bộ đội bước vào đợt tiến công cuối cùng. Ngày 7/5/1954, chiến dịch kết thúc thắng lợi.',
      },
      {
        title: 'Hậu phương và công tác hậu cần',
        text: 'Chiến dịch còn là nỗ lực lớn của lực lượng phục vụ phía sau mặt trận. Mở đường, gánh gạo, vận chuyển thực phẩm và bảo đảm vật chất là những công việc thiết yếu. Các hiện vật như cuốc, gùi và đòn gánh được lưu giữ tại bảo tàng giúp người học hình dung rõ hơn sự đóng góp này.',
      },
      {
        title: 'Tổ chức trận địa và phương pháp tiến công',
        text: 'Điện Biên Phủ đặt ra bài toán tiến công một hệ thống phòng ngự được tổ chức thành nhiều cứ điểm liên kết. Bộ đội không chỉ phải đánh chiếm từng vị trí mà còn cần hạn chế khả năng chi viện, tiếp tế và phản kích của đối phương. Vì vậy, tổ chức trận địa và bảo đảm sức chiến đấu có vai trò xuyên suốt chiến dịch.\n\nHệ thống chiến hào giúp bộ đội tiếp cận, bao vây và từng bước thu hẹp phạm vi kiểm soát của quân Pháp. Cách đánh vây lấn phù hợp với phương châm đánh chắc, tiến chắc: tiến công từng bộ phận, củng cố vị trí đã giành được rồi tạo điều kiện cho bước phát triển tiếp theo.',
      },
      {
        title: 'Vai trò của các cứ điểm phía Đông',
        text: 'Những điểm cao ở phía Đông che chở cho khu trung tâm, khiến các trận đánh tại đây có ý nghĩa quan trọng đối với toàn bộ thế trận. A1 là một vị trí phòng ngự mạnh, nơi cuộc chiến đấu diễn ra giằng co và kéo dài.\n\nViệc giải quyết các cứ điểm này gắn với nhiệm vụ mở đường tiến vào khu trung tâm. Không nên nhìn trận đánh tại A1 như một sự kiện tách rời; cần đặt nó trong sự phối hợp giữa các đơn vị, hệ thống trận địa tiến công và kế hoạch tổng công kích của chiến dịch.',
      },
      {
        title: 'Kết quả và điểm cần ghi nhớ',
        text: 'Tập đoàn cứ điểm Điện Biên Phủ bị đánh bại. Khi hệ thống hóa kiến thức, có thể ghi nhớ ba mốc bắt đầu các đợt tiến công: 13/3, 30/3 và 1/5; mốc kết thúc là 7/5/1954. Nên phân biệt diễn biến quân sự với ý nghĩa lịch sử của thắng lợi.',
      },
      {
        title: 'Ý nghĩa',
        text: 'Thắng lợi đánh dấu bước ngoặt quan trọng của cuộc kháng chiến chống thực dân Pháp. Khi tìm hiểu chiến dịch, cần đặt hoạt động tác chiến trong mối liên hệ với công tác chuẩn bị và sự đóng góp của hậu phương.',
      },
    ],
    furtherSources: [
      {
        label: 'Nghiên cứu về chiến thuật vây lấn ở Điện Biên Phủ',
        url: 'https://baotanglichsu.vn/DataFiles/2024/08/News/Tieng%20Viet/1.8.2024/Thong%20bao%20Khoa%20hoc%20so%201%20nam%202024/003.pdf',
      },
      {
        label: 'Bảo tàng Chiến thắng Điện Biên Phủ: Con đường bộc phá',
        url: 'https://btctdbp.svhttdl.dienbien.gov.vn/portal/pages/2016/Con-duong-boc-pha-vbunj8gk74ow.aspx',
      },
    ],
    additionalSource: {
      label: 'Công tác hậu cần trong chiến dịch Điện Biên Phủ',
      url: 'https://baotanglichsu.vn/vi/Articles/3096/72237/mot-so-hien-vat-ve-cong-tac-hau-can-trong-chien-dich-djien-bien-phu-1954-hien-luu-giu-trung-bay-tai-btlsqg.html',
    },
    source:
      'https://baotanglichsu.vn/vi/Articles/2002/67980/tran-quyet-chien-chien-luoc-tieu-diet-tap-djoan-cu-djiem-djien-bien-phu-13-3-7-5-1954-djot-i-chien-dich-djien-bien-phu-djon-phu-djau.html',
  },
  {
    slug: 'viet-bac',
    title: 'Chiến dịch Việt Bắc Thu – Đông',
    time: 'Thu – Đông 1947',
    location: 'Căn cứ địa Việt Bắc',
    image: '', // URL ảnh đầu bài của chiến dịch Việt Bắc.
    imageCaption: '', // Chú thích và nguồn ảnh Việt Bắc.
    inlineImages: [
      {
        afterSection: 4,
        url: '',
        caption: '',
      },
    ],
    introduction:
      'Chiến thắng Việt Bắc Thu – Đông năm 1947 gắn với cuộc chiến đấu bảo vệ căn cứ địa và cơ quan đầu não kháng chiến.',
    sections: [
      {
        title: 'Bối cảnh',
        text: 'Ngày 7/10/1947, quân Pháp mở cuộc tiến công lên Việt Bắc nhằm đánh vào cơ quan đầu não kháng chiến và bộ đội chủ lực, tìm cách nhanh chóng kết thúc chiến tranh.',
      },
      {
        title: 'Mục tiêu của cuộc chiến đấu',
        text: 'Đối với phía Việt Nam, nhiệm vụ trọng tâm là bảo vệ cơ quan lãnh đạo kháng chiến, giữ gìn lực lượng và đánh bại cuộc tiến công vào căn cứ địa. Không gian chiến đấu rộng, địa hình rừng núi và các tuyến sông ảnh hưởng trực tiếp đến việc tổ chức lực lượng.',
      },
      {
        title: 'Các hướng tiến công của quân Pháp',
        text: 'Cuộc tiến công được triển khai bằng lực lượng đường không kết hợp với các cánh quân đường bộ và đường thủy. Quân Pháp tìm cách hình thành thế bao vây, hội quân tại Việt Bắc. Sự phối hợp giữa các hướng là điều kiện để thực hiện kế hoạch này.',
      },
      {
        title: 'Cách tổ chức chiến đấu',
        text: 'Quân và dân ta sử dụng lực lượng linh hoạt, kết hợp hoạt động của các đơn vị phân tán với lực lượng tập trung. Đánh du kích và vận động chiến được triển khai trên các địa bàn trọng điểm, nhằm ngăn cản, chia cắt và làm suy yếu các mũi tiến quân.',
      },
      {
        title: 'Diễn biến chính',
        text: 'Quân và dân ta tổ chức chiến đấu trước các hướng tiến công đường không, đường bộ và đường thủy của đối phương. Hoạt động du kích kết hợp với các trận đánh tập trung góp phần phá vỡ kế hoạch tiến công.',
      },
      {
        title: 'Những trận đánh trên các tuyến giao thông',
        text: 'Trên đường số 4, trận phục kích tại đèo Bông Lau ngày 30/10/1947 là một chiến công tiêu biểu. Trên hướng sông Lô, những trận đánh ở Đoan Hùng và Khe Lau gây khó khăn cho lực lượng đường thủy. Đèo Giàng trên đường số 3 cũng là địa danh gắn với hoạt động chặn đánh cuối năm 1947.\n\nCác trận đánh diễn ra tại những vị trí khác nhau nhưng cùng tác động đến khả năng cơ động và tiếp tế của đối phương. Khi cánh quân bị ngăn chặn, việc phối hợp giữa các hướng tiến công trở nên khó khăn hơn, làm suy giảm hiệu quả của kế hoạch bao vây căn cứ địa.',
      },
      {
        title: 'Địa hình và sự phối hợp giữa các lực lượng',
        text: 'Không gian Việt Bắc gồm địa hình rừng núi, các trục đường bộ và hệ thống sông. Địa hình này vừa đặt ra khó khăn về vận chuyển, liên lạc, vừa tạo điều kiện cho những trận phục kích và cách tổ chức lực lượng linh hoạt.\n\nLực lượng kháng chiến khai thác những điểm yếu của đối phương khi di chuyển ra khỏi công sự và xa sự hỗ trợ trực tiếp. Hoạt động của bộ đội kết hợp với nhân dân địa phương góp phần bảo vệ cơ quan lãnh đạo, duy trì thông tin và làm cho cuộc tiến công không đạt được mục tiêu chiến lược.',
      },
      {
        title: 'Kết quả',
        text: 'Cuộc tiến công của quân Pháp không đạt được mục tiêu đề ra. Cơ quan đầu não và căn cứ địa kháng chiến được bảo vệ; lực lượng kháng chiến tiếp tục được củng cố. Chiến thắng cho thấy vai trò của sự phối hợp giữa bộ đội và nhân dân tại địa bàn chiến đấu.',
      },
      {
        title: 'Đặt chiến dịch trong tiến trình kháng chiến',
        text: 'Việt Bắc 1947 thuộc giai đoạn đầu của cuộc kháng chiến toàn quốc. Để hiểu ý nghĩa của chiến thắng, cần đối chiếu mục tiêu tiến công của Pháp với kết quả thực tế, từ đó giải thích vì sao chiến lược đánh nhanh thắng nhanh bị thất bại.',
      },
      {
        title: 'Ý nghĩa',
        text: 'Cơ quan đầu não kháng chiến được bảo vệ. Thắng lợi làm thất bại chiến lược đánh nhanh thắng nhanh của thực dân Pháp và củng cố căn cứ địa kháng chiến.',
      },
    ],
    furtherSources: [
      {
        label: 'Chiến thắng Việt Bắc Thu–Đông 1947 và công tác tham mưu',
        url: 'https://www.qdnd.vn/quoc-phong-an-ninh/xay-dung-quan-doi/chien-thang-viet-bac-thu-dong-1947-buoc-truong-thanh-cua-bo-tong-tham-muu-526840',
      },
      {
        label: 'Nghiên cứu về báo Khe Lau và chiến thắng Việt Bắc',
        url: 'https://baotanglichsu.vn/DataFiles/asset/upload/data_hung_/thang_11_2018/thong_bao_khoa_hoc_so_1_/Bao_Khe_lau..._Truong_Thi_Hai.pdf',
      },
    ],
    additionalSource: {
      label: 'Lịch sử Biên niên Đảng Cộng sản Việt Nam – Tập 3',
      url: 'https://tulieuvankien.dangcongsan.vn/van-kien-tu-lieu-ve-dang/book/lich-su-dang/lich-su-bien-nien-dang-cong-san-viet-nam-tap-3-176?categoryId=102000083',
    },
    source:
      'https://baotanglichsu.vn/vi/Articles/2002/68072/chien-thang-viet-bac-thu-djong-nam-1947-chien-luoc-djanh-nhanh-thang-nhanh-cua-thuc-dan-phap-bi-that-bai.html',
  },
  {
    slug: 'bien-gioi',
    title: 'Chiến dịch Biên giới Thu – Đông',
    time: 'Thu – Đông 1950',
    location: 'Vùng biên giới phía Bắc, tuyến đường số 4',
    image: '', // URL ảnh đầu bài của chiến dịch Biên giới.
    imageCaption: '', // Chú thích và nguồn ảnh Biên giới.
    inlineImages: [
      {
        afterSection: 4,
        url: '',
        caption: '',
      },
    ],
    introduction:
      'Chiến dịch Biên giới năm 1950 là một chiến dịch tiến công quan trọng, gắn với mục tiêu mở thông biên giới và củng cố căn cứ địa Việt Bắc.',
    sections: [
      {
        title: 'Bối cảnh',
        text: 'Trong bối cảnh quốc tế và trong nước có chuyển biến, việc khai thông đường liên lạc với bên ngoài và mở rộng căn cứ địa trở thành yêu cầu quan trọng của cuộc kháng chiến.',
      },
      {
        title: 'Mục tiêu chiến dịch',
        text: 'Chiến dịch hướng tới tiêu diệt một bộ phận lực lượng quân Pháp, giải phóng một phần vùng biên giới và mở rộng căn cứ địa Việt Bắc. Việc khai thông đường liên lạc với bên ngoài có ý nghĩa quan trọng đối với điều kiện phát triển của cuộc kháng chiến.',
      },
      {
        title: 'Diễn biến chính',
        text: 'Ngày 16/9/1950, quân ta tiến công Đông Khê, mở màn chiến dịch. Các hoạt động tác chiến tiếp theo trên tuyến đường số 4 làm thay đổi thế bố trí của quân Pháp ở khu vực biên giới.',
      },
      {
        title: 'Trận mở màn Đông Khê',
        text: 'Đông Khê là vị trí được lựa chọn để mở đầu chiến dịch. Cuộc tiến công ngày 16/9/1950 tác động đến thế bố trí của đối phương trên tuyến đường số 4, tạo điều kiện cho các hoạt động tác chiến tiếp theo. Chủ tịch Hồ Chí Minh trực tiếp theo dõi mặt trận.',
      },
      {
        title: 'Phát triển chiến dịch',
        text: 'Sau trận mở màn, bộ đội tiếp tục tác chiến với các lực lượng quân Pháp cơ động và rút lui trên tuyến biên giới. Đông Khê, Cốc Xá và điểm cao 477 là những địa danh cần chú ý khi tìm hiểu các trận đánh then chốt và sự phát triển của chiến dịch.',
      },
      {
        title: 'Vì sao lựa chọn Đông Khê?',
        text: 'Đông Khê nằm trên tuyến phòng thủ đường số 4 và có vị trí quan trọng giữa các cứ điểm ở vùng biên giới. Tiến công vị trí này tạo ra khả năng chia cắt thế bố trí của quân Pháp, đồng thời buộc đối phương phải xử trí bằng lực lượng cơ động.\n\nTrận đánh mở đầu vì vậy gắn với cả kế hoạch phát triển chiến dịch. Lựa chọn mục tiêu không chỉ dựa vào khả năng chiếm một cứ điểm, mà còn phải xét tác động của nó đến các lực lượng có thể tiến lên cứu viện hoặc rút lui trên tuyến đường.',
      },
      {
        title: 'Đánh điểm, diệt viện và các trận then chốt',
        text: 'Sau khi Đông Khê bị đánh chiếm, chiến dịch chuyển sang đối phó với những binh đoàn cơ động của quân Pháp. Khu vực Cốc Xá và điểm cao 477 trở thành các địa bàn chiến đấu then chốt trong đầu tháng 10/1950.\n\nPhương pháp đánh điểm, diệt viện liên kết việc tiến công vị trí phòng ngự với đánh lực lượng đến ứng cứu. Điều này đòi hỏi chuẩn bị chiến trường, dự kiến phản ứng của đối phương và hiệp đồng giữa các đơn vị. Các trận đánh kế tiếp góp phần làm tan vỡ hệ thống phòng thủ biên giới của quân Pháp.',
      },
      {
        title: 'Kết quả và chuyển biến trên chiến trường',
        text: 'Một vùng biên giới được giải phóng, căn cứ địa Việt Bắc được mở rộng và đường liên lạc quốc tế thuận lợi hơn. Thắng lợi tạo chuyển biến quan trọng, giúp phía Việt Nam giành quyền chủ động trên chiến trường chính Bắc Bộ.',
      },
      {
        title: 'Điểm khác với Việt Bắc 1947',
        text: 'Có thể học hai chiến dịch bằng cách đối chiếu nhiệm vụ: Việt Bắc 1947 gắn với việc đánh bại cuộc tiến công vào căn cứ địa; Biên giới 1950 thể hiện sự chủ động mở chiến dịch tiến công. Cách so sánh này giúp nhận ra bước trưởng thành của lực lượng kháng chiến.',
      },
      {
        title: 'Ý nghĩa',
        text: 'Chiến thắng góp phần giải phóng một vùng biên giới, mở rộng căn cứ địa Việt Bắc và tạo điều kiện thuận lợi cho liên lạc quốc tế. Quy mô tổ chức chiến dịch thể hiện bước phát triển của lực lượng kháng chiến.',
      },
    ],
    furtherSources: [
      {
        label: 'Trận then chốt tạo đà đánh điểm, diệt viện',
        url: 'https://www.qdnd.vn/quoc-phong-an-ninh/nghe-thuat-quan-su-vn/tran-then-chot-tao-da-danh-diem-diet-vien-qua-chien-dich-bien-gioi-592243',
      },
      {
        label: 'Bộ Tổng Tham mưu chỉ đạo tác chiến trong Chiến dịch Biên giới',
        url: 'https://www.qdnd.vn/quoc-phong-an-ninh/nghe-thuat-quan-su-vn/bo-tong-tham-muu-chi-dao-tac-chien-trong-chien-dich-bien-gioi-1950-mot-so-bai-hoc-kinh-nghiem-lon-640249',
      },
    ],
    additionalSource: {
      label: 'Chọn và đánh thắng trận then chốt chiến dịch',
      url: 'https://www.qdnd.vn/quoc-phong-an-ninh/nghe-thuat-quan-su-vn/chon-va-danh-thang-tran-then-chot-chien-dich-553557',
    },
    source:
      'https://baotanglichsu.vn/VI/Articles/3097/18574/chien-dich-bien-gioi-thu-djong-16-9-17-10-1950-su-thanh-cong-trong-su-dung-ke-hoach-tac-chien.html',
  },
];

type Props = {
  slug: string;
  currentUser: AuthUser | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onNavigate: (tab: string) => void;
};
export default function CampaignPage({
  slug,
  currentUser,
  onOpenLogin,
  onLogout,
  onNavigate,
}: Props) {
  const campaign = campaigns.find((c) => c.slug === slug);
  return (
    <div className="history-home history-public-home" style={historySurface}>
      <div
        className="history-home__ornament history-home__ornament--left"
        aria-hidden="true"
      />
      <div
        className="history-home__ornament history-home__ornament--right"
        aria-hidden="true"
      />
      <HistoryMasthead eyebrow="CỔNG HỌC TẬP • LỊCH SỬ VIỆT NAM" />
      <PublicNavigation
        currentUser={currentUser}
        activeSection="featured"
        onOpenLogin={onOpenLogin}
        onLogout={onLogout}
        onNavigate={onNavigate}
      />
      <main className="history-content public-campaign-page">
        <a className="public-home-detail" href="/#featured">
          Về các chiến dịch tiêu biểu
        </a>
        {campaign ? (
          <SectionPanel title={campaign.title}>
            <p className="public-campaign-page__metadata">
              {campaign.time} · {campaign.location}
            </p>
            <p className="public-campaign-page__intro">{campaign.introduction}</p>
            {campaign.image.trim() && (
              <figure>
                <img src={campaign.image} alt={campaign.imageCaption || campaign.title} />
                {campaign.imageCaption && (
                  <figcaption>{campaign.imageCaption}</figcaption>
                )}
              </figure>
            )}
            <details className="public-campaign-page__toc" open>
              <summary>Mục lục bài viết</summary>
              <ol>
                {campaign.sections.map((s, index) => (
                  <li key={s.title}>
                    <a href={`#${campaign.slug}-muc-${index + 1}`}>{s.title}</a>
                  </li>
                ))}
              </ol>
            </details>
            <article className="public-campaign-page__body" aria-label={campaign.title}>
              {campaign.sections.map((s, index) => (
                <section id={`${campaign.slug}-muc-${index + 1}`} key={s.title}>
                  <h2>
                    {index + 1}. {s.title}
                  </h2>
                  {s.text.split('\n\n').map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                  {campaign.inlineImages
                    .filter(
                      (image) => image.afterSection === index + 1 && image.url.trim(),
                    )
                    .map((image, imageIndex) => (
                      <figure
                        className="public-campaign-page__inline-image"
                        key={`${image.afterSection}-${imageIndex}`}
                      >
                        <img
                          src={image.url}
                          alt={image.caption || `${campaign.title}: ${s.title}`}
                          loading="lazy"
                        />
                        {image.caption && <figcaption>{image.caption}</figcaption>}
                      </figure>
                    ))}
                </section>
              ))}
            </article>
            <section className="public-campaign-page__source">
              <h2>Nguồn tham khảo</h2>
              <ul>
                <li>
                  <a href={campaign.source} target="_blank" rel="noreferrer">
                    Bảo tàng Lịch sử quốc gia: {campaign.title}
                  </a>
                </li>
                <li>
                  <a
                    href={campaign.additionalSource.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {campaign.additionalSource.label}
                  </a>
                </li>
                {campaign.furtherSources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.label}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <nav className="public-campaign-page__related" aria-label="Chiến dịch khác">
              <h2>Khám phá thêm</h2>
              {campaigns
                .filter((c) => c.slug !== slug)
                .map((c) => (
                  <a key={c.slug} href={`/?view=campaign&campaign=${c.slug}`}>
                    {c.title}
                  </a>
                ))}
            </nav>
          </SectionPanel>
        ) : (
          <SectionPanel title="Không tìm thấy bài giới thiệu">
            <p>
              Địa chỉ bài giới thiệu không hợp lệ. Vui lòng quay lại danh sách để chọn
              chiến dịch.
            </p>
          </SectionPanel>
        )}
      </main>
      <div className="history-footer-gap" />
      <HistoryFooter />
    </div>
  );
}
