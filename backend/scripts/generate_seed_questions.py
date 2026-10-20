import json
import uuid
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

# Danh sách 16 topics tương ứng với file 03_historical_topics.json
TOPICS = [
    {
        "id": "c1010101-cccc-cccc-cccc-cccccccccccc",
        "title": "Cách mạng Tháng Tám (1945)",
        "questions": [
            {
                "content": "Bản Tuyên ngôn Độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa được Chủ tịch Hồ Chí Minh đọc vào ngày nào?",
                "difficulty": "EASY", "b": -1.2, "a": 1.1,
                "options": [
                    ("A", "Ngày 19 tháng 8 năm 1945", False),
                    ("B", "Ngày 2 tháng 9 năm 1945", True),
                    ("C", "Ngày 23 tháng 8 năm 1945", False),
                    ("D", "Ngày 30 tháng 8 năm 1945", False)
                ],
                "explanation": "Ngày 2/9/1945, tại Quảng trường Ba Đình (Hà Nội), Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.",
                "source": "SGK Lịch sử 12, NXB Giáo dục"
            },
            {
                "content": "Sự kiện nào đánh dấu chế độ phong kiến Việt Nam hoàn toàn sụp đổ trong Cách mạng Tháng Tám 1945?",
                "difficulty": "MEDIUM", "b": 0.1, "a": 1.2,
                "options": [
                    ("A", "Khởi nghĩa thắng lợi ở Hà Nội", False),
                    ("B", "Khởi nghĩa thắng lợi ở Sài Gòn", False),
                    ("C", "Vua Bảo Đại tuyên bố thoái vị và trao ấn kiếm", True),
                    ("D", "Chính phủ Lâm thời ra mắt quốc dân", False)
                ],
                "explanation": "Ngày 30/8/1945, tại Huế, vua Bảo Đại tuyên bố thoái vị trao ấn kiếm cho đại diện chính phủ Việt Nam Dân chủ Cộng hòa.",
                "source": "SGK Lịch sử 12"
            },
            {
                "content": "Nguyên nhân quyết định nhất dẫn đến thắng lợi của Cách mạng Tháng Tám năm 1945 là gì?",
                "difficulty": "HARD", "b": 1.4, "a": 1.6,
                "options": [
                    ("A", "Sự lãnh đạo đúng đắn, sáng suốt của Đảng Cộng sản Đông Dương", True),
                    ("B", "Liên Xô và quân Đồng minh đánh bại phát xít Nhật", False),
                    ("C", "Truyền thống yêu nước nồng nàn của dân tộc Việt Nam", False),
                    ("D", "Khối liên minh công - nông được củng cố vững chắc", False)
                ],
                "explanation": "Sự lãnh đạo của Đảng và Chủ tịch Hồ Chí Minh với đường lối cách mạng đúng đắn là nhân tố quyết định hàng đầu.",
                "source": "Lịch sử Đảng Cộng sản Việt Nam"
            }
        ]
    },
    {
        "id": "c1020202-cccc-cccc-cccc-cccccccccccc",
        "title": "Kháng chiến toàn quốc bùng nổ (1946)",
        "questions": [
            {
                "content": "Chủ tịch Hồ Chí Minh ra 'Lời kêu gọi Toàn quốc kháng chiến' vào thời điểm nào?",
                "difficulty": "EASY", "b": -1.0, "a": 1.0,
                "options": [
                    ("A", "Đêm 19 tháng 12 năm 1946", True),
                    ("B", "Sáng 20 tháng 11 năm 1946", False),
                    ("C", "Ngày 6 tháng 3 năm 1946", False),
                    ("D", "Ngày 14 tháng 9 năm 1946", False)
                ],
                "explanation": "Đêm 19/12/1946, Chủ tịch Hồ Chí Minh thay mặt Trung ương Đảng và Chính phủ ra Lời kêu gọi toàn quốc kháng chiến.",
                "source": "SGK Lịch sử 12"
            },
            {
                "content": "Đường lối kháng chiến chống thực dân Pháp của Đảng ta được xác định mang tính chất gì?",
                "difficulty": "MEDIUM", "b": 0.2, "a": 1.3,
                "options": [
                    ("A", "Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh và tranh thủ ủng hộ quốc tế", True),
                    ("B", "Đánh nhanh thắng nhanh, tập trung quân sự cao độ", False),
                    ("C", "Dựa hoàn toàn vào viện trợ của các nước xã hội chủ nghĩa", False),
                    ("D", "Khởi nghĩa từng phần tiến lên tổng khởi nghĩa", False)
                ],
                "explanation": "Đường lối kháng chiến chống Pháp là: Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh và tranh thủ sự ủng hộ quốc tế.",
                "source": "Văn kiện Đảng toàn tập"
            },
            {
                "content": "Ý nghĩa chiến lược quan trọng nhất của cuộc chiến đấu 60 ngày đêm giam chân địch ở Hà Nội cuối năm 1946 là gì?",
                "difficulty": "HARD", "b": 1.2, "a": 1.4,
                "options": [
                    ("A", "Tiêu diệt toàn bộ sinh lực quân đội viễn chinh Pháp", False),
                    ("B", "Bảo vệ an toàn cho Trung ương Đảng, Chính phủ rút lên căn cứ Việt Bắc", True),
                    ("C", "Buộc thực dân Pháp phải ký hiệp ước hòa bình", False),
                    ("D", "Chấm dứt hoàn toàn sự hiện diện của quân Pháp tại miền Bắc", False)
                ],
                "explanation": "Cuộc chiến đấu giam chân địch ở Hà Nội đã hoàn thành xuất sắc nhiệm vụ bảo vệ cơ quan đầu não kháng chiến di chuyển an toàn lên căn cứ địa Việt Bắc.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "c1030303-cccc-cccc-cccc-cccccccccccc",
        "title": "Chiến dịch Việt Bắc Thu - Đông (1947)",
        "questions": [
            {
                "content": "Âm mưu chủ yếu của thực dân Pháp khi mở cuộc tấn công lên căn cứ Việt Bắc Thu - Đông 1947 là gì?",
                "difficulty": "MEDIUM", "b": 0.0, "a": 1.2,
                "options": [
                    ("A", "Đánh nhanh thắng nhanh, bắt sống cơ quan đầu não kháng chiến của ta", True),
                    ("B", "Giành quyền kiểm soát tuyến biên giới Việt - Trung", False),
                    ("C", "Phong tỏa vịnh Bắc Bộ", False),
                    ("D", "Thực hiện chính sách dồn dân lập ấp", False)
                ],
                "explanation": "Pháp muốn đánh đòn chớp nhoáng tiêu diệt cơ quan đầu não và bộ đội chủ lực của ta để kết thúc nhanh chiến tranh.",
                "source": "SGK Lịch sử 12"
            },
            {
                "content": "Chiến thắng Việt Bắc Thu - Đông 1947 có ý nghĩa to lớn nào sau đây?",
                "difficulty": "MEDIUM", "b": 0.3, "a": 1.1,
                "options": [
                    ("A", "Đánh bại hoàn toàn ý chí xâm lược của thực dân Pháp", False),
                    ("B", "Buộc Pháp phải chuyển từ 'đánh nhanh thắng nhanh' sang 'đánh lâu dài'", True),
                    ("C", "Giải phóng toàn bộ vùng đồng bằng Bắc Bộ", False),
                    ("D", "Khai thông đường tiếp tế với các nước xã hội chủ nghĩa", False)
                ],
                "explanation": "Thất bại ở Việt Bắc buộc thực dân Pháp phải từ bỏ kế hoạch đánh nhanh thắng nhanh, chuyển sang đánh lâu dài với ta.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "c1040404-cccc-cccc-cccc-cccccccccccc",
        "title": "Chiến dịch Biên giới Thu - Đông (1950)",
        "questions": [
            {
                "content": "Điểm khác biệt căn bản về mục tiêu tác chiến giữa chiến dịch Biên giới 1950 so với chiến dịch Việt Bắc 1947 là gì?",
                "difficulty": "HARD", "b": 1.5, "a": 1.7,
                "options": [
                    ("A", "Biên giới 1950 là chiến dịch chủ động tiến công lớn đầu tiên của quân ta", True),
                    ("B", "Việt Bắc 1947 quân ta tập trung phòng ngự thụ động", False),
                    ("C", "Biên giới 1950 nhằm bảo vệ thủ đô Hà Nội", False),
                    ("D", "Biên giới 1950 có sự tham gia trực tiếp của không quân Liên Xô", False)
                ],
                "explanation": "Chiến dịch Biên giới 1950 đánh dấu bước ngoặt ta giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ qua đòn chủ động tiến công.",
                "source": "Lịch sử Quân sự Việt Nam"
            },
            {
                "content": "Trận mở màn then chốt giành thắng lợi trong chiến dịch Biên giới 1950 diễn ra tại cứ điểm nào?",
                "difficulty": "EASY", "b": -0.6, "a": 1.0,
                "options": [
                    ("A", "Đông Khê", True),
                    ("B", "Thất Khê", False),
                    ("C", "Cao Bằng", False),
                    ("D", "Đình Lập", False)
                ],
                "explanation": "Quân ta chọn đánh Đông Khê làm trận mở màn để cô lập Cao Bằng và chia cắt phòng tuyến của địch trên Đường số 4.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "c1070707-cccc-cccc-cccc-cccccccccccc",
        "title": "Chiến dịch Điện Biên Phủ (1954)",
        "questions": [
            {
                "content": "Đại tướng Võ Nguyên Giáp đã quyết định chuyển phương châm tác chiến tại Điện Biên Phủ từ:",
                "difficulty": "MEDIUM", "b": 0.4, "a": 1.5,
                "options": [
                    ("A", "'Đánh nhanh, thắng nhanh' sang 'Đánh chắc, tiến chắc'", True),
                    ("B", "'Đánh chắc, tiến chắc' sang 'Đánh nhanh, thắng nhanh'", False),
                    ("C", "'Vừa đánh vừa đàm' sang 'Tổng công kích'", False),
                    ("D", "'Phòng ngự chiều sâu' sang 'Tập kích chiến lược'", False)
                ],
                "explanation": "Quyết định thay đổi phương châm tác chiến ngày 26/1/1954 được xem là quyết định lịch sử khó khăn nhất nhưng sáng suốt nhất của Đại tướng Võ Nguyên Giáp.",
                "source": "Hồi ký Đại tướng Võ Nguyên Giáp"
            },
            {
                "content": "Tập đoàn cứ điểm Điện Biên Phủ của Pháp được mệnh danh là gì?",
                "difficulty": "EASY", "b": -0.8, "a": 1.0,
                "options": [
                    ("A", "'Pháo đài bất khả xâm phạm'", True),
                    ("B", "'Con nhím khổng lồ'", False),
                    ("C", "'Lá chắn thép'", False),
                    ("D", "'Vành đai trắng'", False)
                ],
                "explanation": "Tướng Nava và các tướng lĩnh Pháp, Mỹ ca ngợi Điện Biên Phủ là 'pháo đài bất khả xâm phạm'.",
                "source": "SGK Lịch sử 12"
            },
            {
                "content": "Chiều ngày 7/5/1954, sự kiện nào diễn ra tại Điện Biên Phủ đánh dấu chiến dịch toàn thắng?",
                "difficulty": "EASY", "b": -0.9, "a": 1.2,
                "options": [
                    ("A", "Cờ 'Quyết chiến Quyết thắng' tung bay trên nóc hầm tướng De Castries", True),
                    ("B", "Đồi A1 hoàn toàn bị bộc phá san phẳng", False),
                    ("C", "Toàn bộ quân Pháp ở phân khu Nam rút chạy sang Lào", False),
                    ("D", "Pháp tuyên bố rút quân tại hội nghị Genève", False)
                ],
                "explanation": "Lúc 17h30 ngày 7/5/1954, lá cờ Quyết chiến Quyết thắng tung bay trên nóc hầm De Castries, bắt sống toàn bộ bộ chỉ huy.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "c1080808-cccc-cccc-cccc-cccccccccccc",
        "title": "Hiệp định Genève về Đông Dương (1954)",
        "questions": [
            {
                "content": "Hiệp định Genève 1954 lấy giới tuyến quân sự tạm thời tại vĩ tuyến bao nhiêu?",
                "difficulty": "EASY", "b": -1.1, "a": 1.0,
                "options": [
                    ("A", "Vĩ tuyến 17 (sông Bến Hải)", True),
                    ("B", "Vĩ tuyến 16 (Đà Nẵng)", False),
                    ("C", "Vĩ tuyến 13 (Quy Nhơn)", False),
                    ("D", "Vĩ tuyến 20 (Thanh Hóa)", False)
                ],
                "explanation": "Vĩ tuyến 17 dọc sông Bến Hải (Quảng Trị) được quy định làm giới tuyến quân sự tạm thời để tập kết quân đội hai bên.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "d2010101-dddd-dddd-dddd-dddddddddddd",
        "title": "Phong trào Đồng Khởi Bến Tre (1959 - 1960)",
        "questions": [
            {
                "content": "Nghị quyết Trung ương nào của Đảng đã mở đường cho phong trào Đồng Khởi bùng nổ?",
                "difficulty": "MEDIUM", "b": 0.5, "a": 1.4,
                "options": [
                    ("A", "Nghị quyết Trung ương 15 (đầu năm 1959)", True),
                    ("B", "Nghị quyết Đại hội Đảng toàn quốc lần thứ III (1960)", False),
                    ("C", "Nghị quyết Trung ương 21 (1973)", False),
                    ("D", "Chỉ thị Kháng chiến kiến quốc (1945)", False)
                ],
                "explanation": "Nghị quyết 15 của BCH Trung ương Đảng xác định con đường cách mạng miền Nam là dùng bạo lực cách mạng để đánh đổ chính quyền Mỹ - Diệm.",
                "source": "Văn kiện Đảng toàn tập"
            },
            {
                "content": "Ý nghĩa lịch sử quan trọng nhất của phong trào Đồng Khởi (1959 - 1960) là gì?",
                "difficulty": "HARD", "b": 1.3, "a": 1.6,
                "options": [
                    ("A", "Chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công", True),
                    ("B", "Làm phá sản hoàn toàn chiến lược Chiến tranh cục bộ của Mỹ", False),
                    ("C", "Giải phóng hoàn toàn các đô thị lớn ở miền Nam", False),
                    ("D", "Buộc Mỹ phải ký hiệp định rút quân về nước", False)
                ],
                "explanation": "Thắng lợi của Đồng Khởi đánh dấu bước phát triển nhảy vọt của cách mạng miền Nam: từ giữ gìn lực lượng chuyển hẳn sang thế tiến công.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "d2040404-dddd-dddd-dddd-dddddddddddd",
        "title": "Tổng tiến công và nổi dậy Tết Mậu Thân (1968)",
        "questions": [
            {
                "content": "Cuộc Tổng tiến công và nổi dậy Tết Mậu Thân 1968 đã buộc đế quốc Mỹ phải có động thái mang tính bước ngoặt nào?",
                "difficulty": "MEDIUM", "b": 0.6, "a": 1.4,
                "options": [
                    ("A", "Tuyên bố 'Phi Mỹ hóa' chiến tranh và chấp nhận ngồi vào bàn đàm phán Paris", True),
                    ("B", "Rút ngay lập tức toàn bộ quân viễn chinh Mỹ về nước", False),
                    ("C", "Mở rộng chiến tranh sang toàn bộ bán đảo Đông Dương", False),
                    ("D", "Thực hiện ngay việc viện trợ không hoàn lại cho chính quyền Sài Gòn", False)
                ],
                "explanation": "Đòn bất ngờ Mậu Thân 1968 làm lung lay ý chí xâm lược của Mỹ, buộc Tổng thống Johnson ngừng ném bom miền Bắc và chấp nhận đàm phán tại Paris.",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "d2050505-dddd-dddd-dddd-dddddddddddd",
        "title": "Điện Biên Phủ trên không (Hà Nội 1972)",
        "questions": [
            {
                "content": "Trận 'Điện Biên Phủ trên không' cuối năm 1972 diễn ra trong bao nhiêu ngày đêm?",
                "difficulty": "EASY", "b": -1.0, "a": 1.1,
                "options": [
                    ("A", "12 ngày đêm", True),
                    ("B", "55 ngày đêm", False),
                    ("C", "60 ngày đêm", False),
                    ("D", "30 ngày đêm", False)
                ],
                "explanation": "Cuộc chiến đấu anh dũng của quân dân Hà Nội, Hải Phòng diễn ra từ ngày 18 đến 29/12/1972 (12 ngày đêm).",
                "source": "SGK Lịch sử 12"
            }
        ]
    },
    {
        "id": "d2080808-dddd-dddd-dddd-dddddddddddd",
        "title": "Chiến dịch Hồ Chí Minh lịch sử (1975)",
        "questions": [
            {
                "content": "Chiếc xe tăng nào của quân giải phóng đã húc đổ cổng chính Dinh Độc Lập vào trưa 30/4/1975?",
                "difficulty": "EASY", "b": -1.2, "a": 1.2,
                "options": [
                    ("A", "Xe tăng số hiệu 390", True),
                    ("B", "Xe tăng số hiệu 843", False),
                    ("C", "Xe tăng số hiệu 985", False),
                    ("D", "Xe tăng số hiệu 377", False)
                ],
                "explanation": "Xe tăng mang số hiệu 390 (do Vũ Đăng Toàn chỉ huy) húc tung cánh cổng chính; xe 843 húc kẹt tại cổng phụ.",
                "source": "Bảo tàng Lịch sử Quân sự"
            },
            {
                "content": "Thời khắc lịch sử Tổng thống Dương Văn Minh tuyên bố đầu hàng không điều kiện là lúc mấy giờ ngày 30/4/1975?",
                "difficulty": "MEDIUM", "b": 0.2, "a": 1.3,
                "options": [
                    ("A", "11 giờ 30 phút", True),
                    ("B", "9 giờ 00 phút", False),
                    ("C", "12 giờ 30 phút", False),
                    ("D", "15 giờ 00 phút", False)
                ],
                "explanation": "Đúng 11h30 trưa ngày 30/4/1975, cờ giải phóng tung bay trên Dinh Độc Lập, chiến dịch Hồ Chí Minh toàn thắng.",
                "source": "SGK Lịch sử 12"
            }
        ]
    }
]

def main():
    formatted_questions = []
    
    for topic in TOPICS:
        t_id = topic["id"]
        for q in topic["questions"]:
            q_id = str(uuid.uuid4())
            opts = []
            for key, content, is_corr in q["options"]:
                opts.append({
                    "id": str(uuid.uuid4()),
                    "option_key": key,
                    "content": content,
                    "is_correct": is_corr
                })
            
            formatted_questions.append({
                "id": q_id,
                "topic_id": t_id,
                "content": q["content"],
                "difficulty_level": q["difficulty"],
                "irt_b": q["b"],
                "irt_a": q["a"],
                "irt_c": 0.25,
                "explanation": q["explanation"],
                "source_reference": q["source"],
                "options": opts
            })

    output_path = "d:/HUNG/adaptive-history-dl/data/seed/05_questions_and_options.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(formatted_questions, f, ensure_ascii=False, indent=2)
    
    print(f"Đã tạo thành công {len(formatted_questions)} câu hỏi trắc nghiệm chuẩn hóa IRT tại {output_path}")

if __name__ == "__main__":
    main()
