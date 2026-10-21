# Historical content seed

All historical summaries, Markdown content, dates, locations, and graph relations in this directory are **AI-generated drafts based on general knowledge**. They have not been checked against primary or specialist sources and must not be presented as authoritative. No source documents were present in `data/seed/sources/` during this work.

## CẦN NGƯỜI DÙNG DUYỆT

- Review every newly added topic, especially the event dates and locations that describe a campaign spanning multiple months or regions.
- Review the 15 new graph edges. All `PREREQUISITE` and `CAUSAL` edges are explicitly marked for review in their descriptions; chronological edges involving broad or overlapping periods also need review.
- Two seed topics describe the December 1972 air-defense campaign: legacy `TOPIC_US_05` and `TOPIC_DIEN_BIEN_PHU_TREN_KHONG_1972`. The second was added to satisfy the requested code and the question remap; decide whether to merge or retain both before database synchronization.
- Review whether the Củ Chi artifact should remain linked to `TOPIC_US_03` (the broader special-war period) or be linked to a more specific topic.
- Review exact campaign boundaries, place names, and wording for all topics. Unverified casualty and force-size figures were omitted.

Added-topic date/location review list:

| Topic code | Event date in seed | Location in seed |
| --- | --- | --- |
| `TOPIC_DECLARATION_1945` | `1945-09-02` | Quảng trường Ba Đình, Hà Nội |
| `TOPIC_NAM_BO_RESISTANCE_1945` | `1945-09-23` | Nam Bộ |
| `TOPIC_PRELIMINARY_AGREEMENT_1946` | `1946-03-06` | Hà Nội |
| `TOPIC_TRUNG_DU_1950` | `1950-12/1951-02` | Trung du Bắc Bộ |
| `TOPIC_PARTY_CONGRESS_1951` | `1951-02` | Chiêm Hóa, Tuyên Quang |
| `TOPIC_HOA_BINH_1951` | `1951-12/1952-02` | Hòa Bình |
| `TOPIC_THUONG_LAO_1953` | `1953-04/1953-05` | Thượng Lào |
| `TOPIC_RESOLUTION_15_1959` | `1959-01` | Hà Nội |
| `TOPIC_TRUONG_SON_1959` | `1959-05-19` | Dãy Trường Sơn |
| `TOPIC_STRATEGIC_HAMLETS_1963` | `1963/1965` | Miền Nam Việt Nam |
| `TOPIC_VAN_TUONG_1965` | `1965-08-18` | Vạn Tường, Quảng Ngãi |
| `TOPIC_ROUTE9_LAOS_1971` | `1971-02/1971-03` | Đường 9, Nam Lào |
| `TOPIC_EASTER_OFFENSIVE_1972` | `1972-03-30` | Quảng Trị và một số chiến trường miền Nam |
| `TOPIC_DIEN_BIEN_PHU_TREN_KHONG_1972` | `1972-12-18/1972-12-29` | Hà Nội, Hải Phòng và miền Bắc |
| `TOPIC_HUE_DANANG_1975` | `1975-03` | Huế – Đà Nẵng |

The seed currently contains 2 periods, 31 topics (the original 16 UUIDs and codes retained, plus 15 additions), 30 directed edges, 20 questions, and 4 artifacts. The graph is intended to be connected and acyclic and includes all three relation types. These counts are read from the JSON files by the validator rather than fixed in code.
