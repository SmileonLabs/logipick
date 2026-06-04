--
-- PostgreSQL database dump
--

\restrict 8z1SE3NQHf5GM1LNTUEP9Lwqb5FtCJ0cVIjz4P5I8m6MNCvn7WUw5DUnUrGzev0

-- Dumped from database version 16.10
-- Dumped by pg_dump version 16.10

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: companies; Type: TABLE DATA; Schema: public; Owner: -
--

SET SESSION AUTHORIZATION DEFAULT;

ALTER TABLE public.companies DISABLE TRIGGER ALL;

COPY public.companies (id, name, business_number, representative_name, contact_email, credit_limit, available_credit, created_at, updated_at) FROM stdin;
2	그린오피스 (주)	987-65-43210	박사장	admin@greenoffice.kr	20000000.00	18000000.00	2026-06-01 08:54:52.017495	2026-06-01 08:54:52.017495
3	로지픽 운영팀	000-00-00000	로지픽	ops@logipick.kr	0.00	0.00	2026-06-01 10:19:49.607025	2026-06-01 10:19:49.607025
1	테크노솔루션 주식회사	123-45-67890	김대표	admin@technosolution.kr	50000000.00	38198512.00	2026-06-01 08:54:52.017495	2026-06-04 09:48:05.526
\.


ALTER TABLE public.companies ENABLE TRIGGER ALL;

--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.departments DISABLE TRIGGER ALL;

COPY public.departments (id, company_id, name, created_at, updated_at) FROM stdin;
1	1	개발팀	2026-06-02 16:33:29.153824	2026-06-02 16:33:29.153824
2	1	영업팀	2026-06-02 16:33:29.153824	2026-06-02 16:33:29.153824
3	1	총무팀	2026-06-02 16:33:29.153824	2026-06-02 16:33:29.153824
\.


ALTER TABLE public.departments ENABLE TRIGGER ALL;

--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.users DISABLE TRIGGER ALL;

COPY public.users (id, company_id, name, email, password_hash, role, created_at, updated_at, department_id) FROM stdin;
3	2	박지호	admin@greenoffice.kr	$2b$10$9rMZt2GyVs.BzV68.1mk8On6oC9rXeOTaMp/Ax7zm7sYFM4C0LeAi	ADMIN	2026-06-01 08:55:04.498493	2026-06-01 10:33:16.130868	\N
1	1	김민준	admin@technosolution.kr	$2b$10$9rMZt2GyVs.BzV68.1mk8On6oC9rXeOTaMp/Ax7zm7sYFM4C0LeAi	ADMIN	2026-06-01 08:55:04.498493	2026-06-01 10:33:05.660866	3
4	3	로지픽 운영자	ops@logipick.kr	$2b$10$Cv6KtD2bXTGZcCo/kTB.buNWnidOc/12OZeSNTKEOOOJ.hPWGchMC	SUPER_ADMIN	2026-06-01 10:20:02.215646	2026-06-01 10:33:22.08782	\N
2	1	이수연	su@technosolution.kr	$2b$10$535of8O92OCnqy1zN3yYp.czyNeGg3STipPiMJ31FCTJLj.waV/9i	EMPLOYEE	2026-06-01 08:55:04.498493	2026-06-01 10:34:59.864	1
\.


ALTER TABLE public.users ENABLE TRIGGER ALL;

--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.orders DISABLE TRIGGER ALL;

COPY public.orders (id, order_number, user_id, company_id, total_amount, logipick_amount, status, created_at, updated_at, review_status, flag_reason, department_id) FROM stdin;
31	LP-20260602-56308	1	1	37000.00	38850.00	PENDING	2026-06-02 18:54:26.998888	2026-06-02 18:54:26.998888	NORMAL	\N	3
226	LP-20260604-85878	1	1	6620.00	6951.00	PENDING	2026-06-04 09:48:05.510723	2026-06-04 09:48:05.510723	FLAGGED	피죤 초고농축 시그니처 섬유유연제 리필 미스틱 레인: 사무실 청소 및 위생용품으로 적합하지 않으며, 개인 소비로 보이는 항목입니다.	3
3	LP-20260310-00789	1	1	342000.00	359100.00	SHIPPING	2026-03-10 08:00:00	2026-03-12 09:00:00	NORMAL	\N	1
6	LP-20260601-00001	2	1	48000.00	50400.00	PENDING	2026-06-01 08:55:21.988561	2026-06-01 08:55:21.988561	NORMAL	\N	1
7	LP-20260602-40511	2	1	49000.00	51450.00	PENDING	2026-06-02 04:24:42.057758	2026-06-02 04:24:42.057758	NORMAL	\N	1
4	LP-20260401-00321	2	1	57000.00	59850.00	PURCHASING	2026-04-01 11:00:00	2026-04-01 13:00:00	NORMAL	\N	2
5	LP-20260528-00654	1	1	215000.00	225750.00	PENDING	2026-05-28 09:30:00	2026-05-28 09:30:00	NORMAL	\N	2
10	LP-20260602-35369	1	1	78910.00	82857.00	PENDING	2026-06-02 07:56:52.262182	2026-06-02 07:56:52.262182	NORMAL	\N	2
2	LP-20260220-00456	2	1	89500.00	93975.00	COMPLETED	2026-02-20 10:30:00	2026-02-24 11:00:00	NORMAL	\N	3
1	LP-20260115-00123	1	1	125000.00	131250.00	COMPLETED	2026-01-15 09:00:00	2026-06-01 10:43:28.809273	NORMAL	\N	3
8	LP-20260602-45852	2	1	46000.00	48300.00	PENDING	2026-06-02 05:22:18.072243	2026-06-02 05:22:18.072243	NORMAL	\N	3
9	LP-20260602-33433	1	1	24900.00	26145.00	PENDING	2026-06-02 07:51:28.863535	2026-06-02 07:51:28.863535	NORMAL	\N	3
19	AGNT-20260127-1	2	1	44700.00	46935.00	COMPLETED	2026-01-27 18:47:07.522	2026-01-27 18:47:07.522	NORMAL	\N	1
20	AGNT-20260228-2	2	1	44700.00	46935.00	COMPLETED	2026-02-28 18:47:07.522	2026-02-28 18:47:07.522	NORMAL	\N	1
21	AGNT-20260331-3	2	1	44700.00	46935.00	COMPLETED	2026-03-31 18:47:07.522	2026-03-31 18:47:07.522	NORMAL	\N	1
22	AGNT-20260501-4	2	1	44700.00	46935.00	COMPLETED	2026-05-01 18:47:07.522	2026-05-01 18:47:07.522	NORMAL	\N	1
23	AGNT-20260202-5	2	1	47800.00	50190.00	COMPLETED	2026-02-02 18:47:07.522	2026-02-02 18:47:07.522	NORMAL	\N	1
24	AGNT-20260304-6	2	1	47800.00	50190.00	COMPLETED	2026-03-04 18:47:07.522	2026-03-04 18:47:07.522	NORMAL	\N	1
25	AGNT-20260403-7	2	1	47800.00	50190.00	COMPLETED	2026-04-03 18:47:07.522	2026-04-03 18:47:07.522	NORMAL	\N	1
26	AGNT-20260505-8	2	1	47800.00	50190.00	COMPLETED	2026-05-05 18:47:07.522	2026-05-05 18:47:07.522	NORMAL	\N	1
27	AGNT-20260207-9	2	1	37000.00	38850.00	COMPLETED	2026-02-07 18:47:07.522	2026-02-07 18:47:07.522	NORMAL	\N	1
28	AGNT-20260308-10	2	1	37000.00	38850.00	COMPLETED	2026-03-08 18:47:07.522	2026-03-08 18:47:07.522	NORMAL	\N	1
29	AGNT-20260406-11	2	1	37000.00	38850.00	COMPLETED	2026-04-06 18:47:07.522	2026-04-06 18:47:07.522	NORMAL	\N	1
30	LP-20260602-60412	1	1	44700.00	46935.00	PENDING	2026-06-02 18:48:43.959202	2026-06-02 18:48:43.959202	NORMAL	\N	3
\.


ALTER TABLE public.orders ENABLE TRIGGER ALL;

--
-- Data for Name: agent_proposals; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.agent_proposals DISABLE TRIGGER ALL;

COPY public.agent_proposals (id, company_id, type, status, dedupe_key, title, reasoning, product_name, source, original_url, image_url, quantity, unit_price, estimated_total, meta, linked_order_id, decided_by_user_id, decided_at, created_at, updated_at) FROM stdin;
3	1	REORDER	PROPOSED	https://www.coupang.com/vp/products/agnt-a4-paper	삼성전자 A4 복사용지 80g 2500매 (5권) 재주문 제안	팀장님, 삼성전자 A4 복사용지 80g 2500매(5권)의 재고가 6월 5일 소진될 것으로 예상됩니다. 구매 주기가 31일인 점을 고려하여, 2권을 재주문할 수 있도록 승인해 주시면 발주하겠습니다.	삼성전자 A4 복사용지 80g 2500매 (5권)	COUPANG	https://www.coupang.com/vp/products/agnt-a4-paper	\N	2	23900.00	50190.00	{"buys": 4, "urgency": "DUE_SOON", "cadenceDays": 31, "daysSinceLast": 28, "lastPurchaseAt": "2026-05-05T18:47:07.522Z", "predictedRunoutAt": "2026-06-05T18:47:07.522Z"}	\N	\N	\N	2026-06-02 18:48:32.738179	2026-06-02 18:48:32.738179
2	1	REORDER	APPROVED	https://www.coupang.com/vp/products/agnt-coffee-mix	맥심 모카골드 마일드 커피믹스 12g 100개입 재주문 제안	팀장님, 맥심 모카골드 마일드 커피믹스의 재고가 6월 1일 소진될 것으로 예상됩니다. 마지막 구매 후 32일이 경과하였으며, 추천 수량은 3개입니다. 승인하시면 발주하겠습니다.	맥심 모카골드 마일드 커피믹스 12g 100개입	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	\N	3	14900.00	46935.00	{"buys": 4, "urgency": "OVERDUE", "cadenceDays": 31, "daysSinceLast": 32, "lastPurchaseAt": "2026-05-01T18:47:07.522Z", "predictedRunoutAt": "2026-06-01T18:47:07.522Z"}	30	1	2026-06-02 18:48:43.969	2026-06-02 18:48:29.734068	2026-06-02 18:48:43.969
1	1	REORDER	DISMISSED	https://smartstore.naver.com/agnt/products/tissue	크리넥스 디럭스 3겹 화장지 30m 30롤 재주문 제안	팀장님, 크리넥스 디럭스 3겹 화장지의 재고가 5월 5일 소진될 것으로 예상됩니다. 구매 주기가 29일이며, 마지막 구매 후 57일이 경과했습니다. 승인하시면 2개를 발주하겠습니다.	크리넥스 디럭스 3겹 화장지 30m 30롤	NAVER	https://smartstore.naver.com/agnt/products/tissue	\N	2	18500.00	38850.00	{"buys": 3, "urgency": "OVERDUE", "cadenceDays": 29, "daysSinceLast": 57, "lastPurchaseAt": "2026-04-06T18:47:07.522Z", "predictedRunoutAt": "2026-05-05T18:47:07.522Z"}	\N	1	2026-06-02 18:48:44.279	2026-06-02 18:48:26.870786	2026-06-02 18:48:44.279
4	1	REORDER	APPROVED	https://smartstore.naver.com/agnt/products/tissue	크리넥스 디럭스 3겹 화장지 30m 30롤 재주문 제안	팀장님, 크리넥스 디럭스 3겹 화장지의 재고가 5월 5일 소진될 것으로 예상됩니다. 현재 구매 주기 29일을 고려할 때, 2세트를 재주문할 필요가 있습니다. 승인하시면 발주하겠습니다.	크리넥스 디럭스 3겹 화장지 30m 30롤	NAVER	https://smartstore.naver.com/agnt/products/tissue	\N	2	18500.00	38850.00	{"buys": 3, "urgency": "OVERDUE", "cadenceDays": 29, "daysSinceLast": 57, "lastPurchaseAt": "2026-04-06T18:47:07.522Z", "predictedRunoutAt": "2026-05-05T18:47:07.522Z"}	31	1	2026-06-02 18:54:26.99	2026-06-02 18:51:28.643196	2026-06-02 18:54:27.006
\.


ALTER TABLE public.agent_proposals ENABLE TRIGGER ALL;

--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.categories DISABLE TRIGGER ALL;

COPY public.categories (id, name, slug, icon, sort_order, created_at) FROM stdin;
1	사무용품	office	📎	0	2026-06-02 04:15:03.608168
3	가전	appliances	🔌	2	2026-06-02 04:15:03.659956
4	생활용품	living	🧴	3	2026-06-02 04:15:03.679984
5	식음료	food	☕	4	2026-06-02 04:15:03.698577
6	가구/인테리어	furniture	🪑	5	2026-06-02 04:15:03.716784
7	청소/위생	cleaning	🧹	6	2026-06-02 04:15:03.738041
8	안전/산업	safety	🦺	7	2026-06-02 04:15:03.755827
9	테스트카테고리-MQhg	testcat-VJXF	\N	0	2026-06-02 04:35:45.645968
2	전자기기	electronics	💻	1	2026-06-02 04:15:03.635429
10	가져온 상품	imported	📦	999	2026-06-02 06:47:55.643403
\.


ALTER TABLE public.categories ENABLE TRIGGER ALL;

--
-- Data for Name: department_budgets; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.department_budgets DISABLE TRIGGER ALL;

COPY public.department_budgets (id, department_id, period, amount, created_at, updated_at) FROM stdin;
1	1	2026-06	100000.00	2026-06-02 16:33:29.218587	2026-06-02 16:33:29.218587
3	3	2026-06	1000000.00	2026-06-02 16:33:29.218587	2026-06-02 16:33:29.218587
2	2	2026-06	150000.00	2026-06-02 16:33:29.218587	2026-06-02 16:46:59.113
\.


ALTER TABLE public.department_budgets ENABLE TRIGGER ALL;

--
-- Data for Name: events; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.events DISABLE TRIGGER ALL;

COPY public.events (id, title, subtitle, image_url, bg_color, link_url, sort_order, is_active, created_at) FROM stdin;
1	신규 입점 기념 특가전	사무용품 전 품목 최대 30% 할인	\N	#03C75A	/category/office	1	t	2026-06-02 04:15:03.772274
2	후불 결제로 부담 없이	여신 한도로 먼저 받고 다음 달 정산	\N	#2563EB	/category/electronics	2	t	2026-06-02 04:15:03.774789
3	탕비실 채우기 기획전	커피 · 생수 · 간식 묶음 할인	\N	#F59E0B	/category/food	3	t	2026-06-02 04:15:03.776952
\.


ALTER TABLE public.events ENABLE TRIGGER ALL;

--
-- Data for Name: order_items; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.order_items DISABLE TRIGGER ALL;

COPY public.order_items (id, order_id, product_name, option_info, quantity, source, original_url, original_price, logipick_price, image_url, created_at, sourced_cost, sourced_url, sourced_title, sourced_mall, sourced_at) FROM stdin;
1	1	3M 스카치 투명 테이프 대용량 10롤	\N	5	COUPANG	https://www.coupang.com/vp/products/123456	18500.00	19425.00	https://images.unsplash.com/photo-1586495777744-4e6b0c9b6b3e?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
2	1	모나미 볼펜 153 검정 20개입	\N	3	NAVER	https://smartstore.naver.com/abc/products/789	9500.00	9975.00	https://images.unsplash.com/photo-1585336261022-680e295ce3fe?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
3	2	삼성전자 A4 복사용지 80g 500매	\N	10	COUPANG	https://www.coupang.com/vp/products/654321	8950.00	9397.00	https://images.unsplash.com/photo-1481253127861-534498168948?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
4	3	알파 포스트잇 메모지 75x75mm 노랑	노랑 100매	20	NAVER	https://smartstore.naver.com/def/products/111	4500.00	4725.00	https://images.unsplash.com/photo-1607434472257-d9f8e57a643d?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
5	3	링크 USB 허브 4포트 USB 3.0	블랙	6	COUPANG	https://www.coupang.com/vp/products/222333	32000.00	33600.00	https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
6	4	바인더 A4 2링 3cm	\N	15	NAVER	https://smartstore.naver.com/ghi/products/444	3800.00	3990.00	https://images.unsplash.com/photo-1553484771-371a605b060b?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
7	5	에이서 24인치 모니터 IPS Full HD	화이트	3	COUPANG	https://www.coupang.com/vp/products/555666	185000.00	194250.00	https://images.unsplash.com/photo-1527443224154-c4a573d81d83?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
8	6	화이트보드 마커 4색 세트	\N	10	NAVER	https://smartstore.naver.com/jkl/products/777	4800.00	5040.00	https://images.unsplash.com/photo-1580974511816-8745ee438cb4?w=400&q=80	2026-06-01 08:55:50.96897	\N	\N	\N	\N	\N
14	10	마루코메 요리정의 맛 모듬 파 + 두부 + 미역 + 유부 36개입, 648g, 1개	\N	2	COUPANG	https://www.coupang.com/vp/products/9016655027?vendorItemId=92186926845&sourceType=HOME_JIKGU_PROMOTION&searchId=feed-1c884a1b6ea044d9b5163ed33fa42b73-3.33.169%3Ajikgu_promotion	9390.00	9860.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/3923/ff0fb09075d93d10d983f60d56b2d8a4e6e892a7eecb1606b4ce6deb4b8d.jpg	2026-06-02 07:56:52.298326	\N	\N	\N	\N	\N
15	10	[6중 복합케어]뉴트라제니스 초임계 알티지 오메가3 1000 트리플코어 비타민D 비타민E, 30정, 1박스	\N	2	COUPANG	https://www.coupang.com/vp/products/8743660355?itemId=25411672627&vendorItemId=94547734752&sourceType=srp_product_ads&clickEventId=ffb87380-5e57-11f1-9d11-871877f4618e&from=home_CategoryBest_ranking&traid=home_CategoryBest_ranking	21000.00	22050.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/image_audit/prod/18369128-efbf-4da8-8536-747cb926be99_fixing_v2.png	2026-06-02 07:56:52.298326	\N	\N	\N	\N	\N
9	7	무선 키보드 마우스 콤보 세트	로지텍	1	NAVER	https://smartstore.naver.com/logistore/products/1000007	49000.00	51450.00	/catalog/electronics_1.jpg	2026-06-02 04:24:42.087121	\N	\N	\N	\N	\N
10	8	테스트수입상품 95hrb	\N	2	NAVER	https://smartstore.naver.com/logistore/products/999	23000.00	24150.00	https://shopping-phinf.pstatic.net/main_x/x.jpg	2026-06-02 05:22:18.105077	\N	\N	\N	\N	\N
11	9	맥심 모카골드 커피믹스 200개입	동서식품	1	NAVER	https://smartstore.naver.com/logistore/products/1000025	24900.00	26145.00	/catalog/food_1.jpg	2026-06-02 07:51:28.869172	\N	\N	\N	\N	\N
231	226	피죤 초고농축 시그니처 섬유유연제 리필 미스틱 레인, 1.3L, 1개	\N	1	NAVER	https://smartstore.naver.com/logistore/products/59943209277	6620.00	6951.00	https://shopping-phinf.pstatic.net/main_5994320/59943209277.20260506151731.jpg	2026-06-04 09:48:05.510723	\N	\N	\N	\N	\N
13	10	곰곰 바쏘 100% 이탈리안 포도씨유, 1L, 1개	\N	1	COUPANG	https://www.coupang.com/vp/products/7225189423?itemId=3252308337&vendorItemId=71239386725&from=home_C2&traid=home_C2&trcid=4750542	9790.00	10280.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/166694523185695-1b60a445-347b-4ea7-83ea-ca63d20ac09c.png	2026-06-02 07:56:52.298326	12200.00	https://smartstore.naver.com/main/products/12368684016	곰곰 바쏘 100% 이탈리안 포도씨유, 1L	든든한 쇼핑	2026-06-02 17:50:24.324
12	10	스윗밸런스 쉬림프 타코랩, 105g, 2개	\N	1	COUPANG	https://www.coupang.com/vp/products/8679992321?itemId=25294397967&vendorItemId=92289757004&sourceType=cmgoms&subSourceType=cmgoms&omsPageId=171388&omsPageUrl=171388	8340.00	8757.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/35f5fc01-7840-4840-b9a4-819bf950580c4482738384331427302.png	2026-06-02 07:56:52.298326	8070.00	https://www.greating.co.kr/market/marketDetail?inflow=1&itemId=166859	타코 쉬림프 랩 샐러드 301g	그리팅	2026-06-02 17:55:58.641
24	19	맥심 모카골드 마일드 커피믹스 12g 100개입	\N	3	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	14900.00	15645.00	\N	2026-06-02 18:47:07.560451	\N	\N	\N	\N	\N
25	20	맥심 모카골드 마일드 커피믹스 12g 100개입	\N	3	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	14900.00	15645.00	\N	2026-06-02 18:47:07.57721	\N	\N	\N	\N	\N
26	21	맥심 모카골드 마일드 커피믹스 12g 100개입	\N	3	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	14900.00	15645.00	\N	2026-06-02 18:47:07.585761	\N	\N	\N	\N	\N
27	22	맥심 모카골드 마일드 커피믹스 12g 100개입	\N	3	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	14900.00	15645.00	\N	2026-06-02 18:47:07.593124	\N	\N	\N	\N	\N
28	23	삼성전자 A4 복사용지 80g 2500매 (5권)	\N	2	COUPANG	https://www.coupang.com/vp/products/agnt-a4-paper	23900.00	25095.00	\N	2026-06-02 18:47:07.601967	\N	\N	\N	\N	\N
29	24	삼성전자 A4 복사용지 80g 2500매 (5권)	\N	2	COUPANG	https://www.coupang.com/vp/products/agnt-a4-paper	23900.00	25095.00	\N	2026-06-02 18:47:07.609455	\N	\N	\N	\N	\N
30	25	삼성전자 A4 복사용지 80g 2500매 (5권)	\N	2	COUPANG	https://www.coupang.com/vp/products/agnt-a4-paper	23900.00	25095.00	\N	2026-06-02 18:47:07.61606	\N	\N	\N	\N	\N
31	26	삼성전자 A4 복사용지 80g 2500매 (5권)	\N	2	COUPANG	https://www.coupang.com/vp/products/agnt-a4-paper	23900.00	25095.00	\N	2026-06-02 18:47:07.622617	\N	\N	\N	\N	\N
32	27	크리넥스 디럭스 3겹 화장지 30m 30롤	\N	2	NAVER	https://smartstore.naver.com/agnt/products/tissue	18500.00	19425.00	\N	2026-06-02 18:47:07.62913	\N	\N	\N	\N	\N
33	28	크리넥스 디럭스 3겹 화장지 30m 30롤	\N	2	NAVER	https://smartstore.naver.com/agnt/products/tissue	18500.00	19425.00	\N	2026-06-02 18:47:07.635292	\N	\N	\N	\N	\N
34	29	크리넥스 디럭스 3겹 화장지 30m 30롤	\N	2	NAVER	https://smartstore.naver.com/agnt/products/tissue	18500.00	19425.00	\N	2026-06-02 18:47:07.641021	\N	\N	\N	\N	\N
35	30	맥심 모카골드 마일드 커피믹스 12g 100개입	\N	3	COUPANG	https://www.coupang.com/vp/products/agnt-coffee-mix	14900.00	15645.00	\N	2026-06-02 18:48:43.959202	\N	\N	\N	\N	\N
36	31	크리넥스 디럭스 3겹 화장지 30m 30롤	\N	2	NAVER	https://smartstore.naver.com/agnt/products/tissue	18500.00	19425.00	\N	2026-06-02 18:54:26.998888	\N	\N	\N	\N	\N
\.


ALTER TABLE public.order_items ENABLE TRIGGER ALL;

--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.products DISABLE TRIGGER ALL;

COPY public.products (id, name, description, category_id, brand, price, image_url, source, external_url, rating, review_count, discount_rate, is_featured, is_new, is_active, created_at, updated_at, images, options, specs) FROM stdin;
2	모나미 153 볼펜 흑색 12자루	사무용품 · 모나미 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	모나미	4200.00	catalog/office_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000002	4.9	8830	0	f	f	t	2026-06-02 04:15:03.618201	2026-06-02 04:15:03.618201	{}	[]	[]
4	포스트잇 노트 큐브 654 5색 세트	사무용품 · 3M 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	3M	9800.00	catalog/office_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000004	4.7	5610	0	f	t	t	2026-06-02 04:15:03.624117	2026-06-02 04:15:03.624117	{}	[]	[]
6	전동 연필깎이 자동 사무용	사무용품 · 딜리 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	딜리	27000.00	catalog/office_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000006	4.4	980	20	f	f	t	2026-06-02 04:15:03.632205	2026-06-02 04:15:03.632205	{}	[]	[]
8	27인치 QHD 사무용 모니터	전자기기 · 삼성 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	삼성	239000.00	catalog/electronics_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000008	4.8	4520	0	t	f	t	2026-06-02 04:15:03.643209	2026-06-02 04:15:03.643209	{}	[]	[]
10	노이즈캔슬링 화상회의 헤드셋	전자기기 · 젠하이저 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	젠하이저	89000.00	catalog/electronics_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000010	4.7	2180	0	f	t	t	2026-06-02 04:15:03.651156	2026-06-02 04:15:03.651156	{}	[]	[]
12	고속 충전 멀티탭 USB 6구	전자기기 · 코드킹 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	코드킹	21900.00	catalog/electronics_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000012	4.6	6240	25	f	f	t	2026-06-02 04:15:03.657106	2026-06-02 04:15:03.657106	{}	[]	[]
14	미니 정수기 냉온수 사무용	가전 · 코웨이 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	코웨이	289000.00	catalog/appliances_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000014	4.7	2240	0	f	f	t	2026-06-02 04:15:03.665926	2026-06-02 04:15:03.665926	{}	[]	[]
16	공기청정기 30평형 사무실용	가전 · LG 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	LG	349000.00	catalog/appliances_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000016	4.9	3450	0	t	f	t	2026-06-02 04:15:03.672404	2026-06-02 04:15:03.672404	{}	[]	[]
18	탁상용 미니 가습기 USB	가전 · 샤오미 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	샤오미	24900.00	catalog/appliances_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000018	4.4	7320	30	f	f	t	2026-06-02 04:15:03.677989	2026-06-02 04:15:03.677989	{}	[]	[]
20	물티슈 캡형 100매 10팩	생활용품 · 마이비데 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	마이비데	13900.00	catalog/living_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000020	4.6	14300	0	t	f	t	2026-06-02 04:15:03.685973	2026-06-02 04:15:03.685973	{}	[]	[]
22	다용도 수납 정리 바구니 5종	생활용품 · 리빙박스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	리빙박스	22000.00	catalog/living_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000022	4.4	1540	10	f	f	t	2026-06-02 04:15:03.691047	2026-06-02 04:15:03.691047	{}	[]	[]
24	방향제 디퓨저 대용량 리필세트	생활용품 · 쟌느 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	쟌느	27900.00	catalog/living_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000024	4.6	4210	20	f	f	t	2026-06-02 04:15:03.695662	2026-06-02 04:15:03.695662	{}	[]	[]
26	생수 2L 12병 사무실 비치용	식음료 · 삼다수 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	삼다수	11900.00	catalog/food_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000026	4.8	19200	0	f	f	t	2026-06-02 04:15:03.704949	2026-06-02 04:15:03.704949	{}	[]	[]
28	초코파이 정 대용량 30개입	식음료 · 오리온 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	오리온	12900.00	catalog/food_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000028	4.6	8820	0	f	f	t	2026-06-02 04:15:03.709414	2026-06-02 04:15:03.709414	{}	[]	[]
30	견과류 믹스넛 소포장 30봉	식음료 · 머거본 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	머거본	18900.00	catalog/food_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000030	4.5	6730	25	f	f	t	2026-06-02 04:15:03.714702	2026-06-02 04:15:03.714702	{}	[]	[]
32	높이조절 전동 스탠딩 책상	가구/인테리어 · 데스커 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	데스커	389000.00	catalog/furniture_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000032	4.9	2180	0	t	f	t	2026-06-02 04:15:03.724171	2026-06-02 04:15:03.724171	{}	[]	[]
34	회의용 테이블 6인용 1800	가구/인테리어 · 리바트 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	리바트	259000.00	catalog/furniture_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000034	4.6	740	0	f	f	t	2026-06-02 04:15:03.728635	2026-06-02 04:15:03.728635	{}	[]	[]
36	LED 모니터 받침대 수납형	가구/인테리어 · 삼익 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	삼익	34900.00	catalog/furniture_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000036	4.6	2910	20	f	f	t	2026-06-02 04:15:03.735822	2026-06-02 04:15:03.735822	{}	[]	[]
38	무선 핸디 청소기 사무실용	청소/위생 · 다이슨 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	다이슨	159000.00	catalog/cleaning_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000038	4.8	3210	0	t	f	t	2026-06-02 04:15:03.743699	2026-06-02 04:15:03.743699	{}	[]	[]
40	종량제 쓰레기봉투 50L 100매	청소/위생 · 크린랲 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	크린랲	21900.00	catalog/cleaning_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000040	4.5	2230	0	f	f	t	2026-06-02 04:15:03.748512	2026-06-02 04:15:03.748512	{}	[]	[]
42	자동 손소독기 비접촉 디스펜서	청소/위생 · 오아 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	오아	39900.00	catalog/cleaning_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000042	4.6	4120	30	f	f	t	2026-06-02 04:15:03.753797	2026-06-02 04:15:03.753797	{}	[]	[]
44	KF94 산업용 방진마스크 50매	안전/산업 · 유한킴벌리 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	유한킴벌리	22900.00	catalog/safety_2.jpg	COUPANG	https://www.coupang.com/vp/products/2000044	4.8	18200	0	t	f	t	2026-06-02 04:15:03.76003	2026-06-02 04:15:03.76003	{}	[]	[]
46	구급함 사무실용 비치 세트	안전/산업 · 녹십자 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	녹십자	34900.00	catalog/safety_4.jpg	COUPANG	https://www.coupang.com/vp/products/2000046	4.6	980	0	f	f	t	2026-06-02 04:15:03.764779	2026-06-02 04:15:03.764779	{}	[]	[]
48	소화기 3.3kg 분말 가정/사무실용	안전/산업 · 한국소방 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	한국소방	18900.00	catalog/safety_6.jpg	COUPANG	https://www.coupang.com/vp/products/2000048	4.7	3340	15	f	f	t	2026-06-02 04:15:03.769155	2026-06-02 04:15:03.769155	{}	[]	[]
55	곰곰 바쏘 100% 이탈리안 포도씨유, 1L, 1개	\N	10	\N	9790.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/166694523185695-1b60a445-347b-4ea7-83ea-ca63d20ac09c.png	COUPANG	https://www.coupang.com/vp/products/7225189423?itemId=3252308337&vendorItemId=71239386725&from=home_C2&traid=home_C2&trcid=4750542	0.0	0	0	f	t	t	2026-06-02 06:54:00.941412	2026-06-02 06:54:00.941412	{}	[]	[]
58	마루코메 요리정의 맛 모듬 파 + 두부 + 미역 + 유부 36개입, 648g, 1개	현재 별점 4.8점, 리뷰 935개를 가진 마루코메 요리정의 맛 모듬 파 + 두부 + 미역 + 유부 36개입, 648g, 1개! 지금 쿠팡에서 더 저렴하고 다양한 즉석국 제품들을 확인해보세요.	10	\N	9390.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/3923/ff0fb09075d93d10d983f60d56b2d8a4e6e892a7eecb1606b4ce6deb4b8d.jpg	COUPANG	https://www.coupang.com/vp/products/9016655027?vendorItemId=92186926845&sourceType=HOME_JIKGU_PROMOTION&searchId=feed-1c884a1b6ea044d9b5163ed33fa42b73-3.33.169%3Ajikgu_promotion	4.8	935	0	f	t	t	2026-06-02 07:22:39.512007	2026-06-02 07:32:10.569	{}	[]	[]
29	캔커피 라떼 240ml 30캔	식음료 · 스타벅스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	스타벅스	33900.00	catalog/food_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000029	4.7	5610	0	f	t	t	2026-06-02 04:15:03.71243	2026-06-02 04:15:03.71243	{}	[]	[]
31	인체공학 메쉬 사무용 의자	가구/인테리어 · 시디즈 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	시디즈	219000.00	catalog/furniture_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000031	4.8	6240	0	t	f	t	2026-06-02 04:15:03.721093	2026-06-02 04:15:03.721093	{}	[]	[]
33	철제 4단 서랍장 사무용 캐비닛	가구/인테리어 · 퍼스맥스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	퍼스맥스	98000.00	catalog/furniture_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000033	4.5	1120	10	f	f	t	2026-06-02 04:15:03.726344	2026-06-02 04:15:03.726344	{}	[]	[]
60	반찬단지 깻잎무침	현재 별점 4.6점, 리뷰 51820개를 가진 반찬단지 깻잎무침! 지금 쿠팡에서 더 저렴하고 다양한 장아찌 제품들을 확인해보세요.	10	반찬단지	8720.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/291105927881740-0b99b96f-22bc-4e21-94c1-3fd3c019885b.JPG	COUPANG	https://www.coupang.com/vp/products/129242970?itemId=380705305&vendorItemId=3922506095&sourceType=cmgoms&subSourceType=cmgoms&omsPageId=92072&omsPageUrl=92072	4.6	51820	0	f	t	t	2026-06-02 07:33:46.843176	2026-06-02 07:38:39.486	{}	[]	[]
64	[6중 복합케어]뉴트라제니스 초임계 알티지 오메가3 1000 트리플코어 비타민D 비타민E, 30정, 1박스	현재 별점 5.0점, 리뷰 117개를 가진 [6중 복합케어]뉴트라제니스 초임계 알티지 오메가3 1000 트리플코어 비타민D 비타민E, 30정, 1박스! 지금 쿠팡에서 더 저렴하고 다양한 MCT오일/영양제 제품들을 확인해보세요.	10	\N	21000.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/image_audit/prod/18369128-efbf-4da8-8536-747cb926be99_fixing_v2.png	COUPANG	https://www.coupang.com/vp/products/8743660355?itemId=25411672627&vendorItemId=94547734752&sourceType=srp_product_ads&clickEventId=ffb87380-5e57-11f1-9d11-871877f4618e&from=home_CategoryBest_ranking&traid=home_CategoryBest_ranking	5.0	117	0	f	t	t	2026-06-02 07:56:23.559732	2026-06-02 07:56:23.559732	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/image_audit/prod/18369128-efbf-4da8-8536-747cb926be99_fixing_v2.png,http://image1.coupangcdn.com/image/vendor_inventory/47d2/544c18516b6a9a5940bfffca0fb382d48e8982669dfce4ea64aa3243611f.png,http://image1.coupangcdn.com/image/vendor_inventory/15a9/b1154e2cc1863092cf372d6e237e536c4900cf1c6c70bdf883986619ace8.png,http://image1.coupangcdn.com/image/vendor_inventory/08bc/2aae2bd847cb85a262a0c545e656d17b73a6f681947af8d1ad7d18e6a5f1.png,http://image1.coupangcdn.com/image/vendor_inventory/f563/b19da9cb93e2cf0a7b8f931c6198efe3d41efdfef40d5f0b782dc258577d.png,http://image1.coupangcdn.com/image/vendor_inventory/eca3/719213ed6cf07f5924bba2ff49a60980f46f3e27047483fa6fb6890a0e40.png,http://image1.coupangcdn.com/image/vendor_inventory/35f1/703e7f34b076b7532b7998b1712bfabc4ab13e7157c80f78076f49b38389.png,http://image1.coupangcdn.com/image/vendor_inventory/1e46/f7811db611ab6652d43f3965e0d22e86ae7261beec34c0f83e088c203f9c.png,http://image1.coupangcdn.com/image/vendor_inventory/7148/8212f5a387a749c3bcf91fbba066bda8f8e6503671d6245945b918e92ff7.png,http://image1.coupangcdn.com/image/vendor_inventory/01a6/d6678a0651ee03e51880795afc6d2d864633dcdf31043ae444a272f0e3b8.png,http://image1.coupangcdn.com/image/vendor_inventory/fe14/56a13397cd660fa5d825235a6837631538616e5e3fba5dd950106573df6f.png}	[]	[]
65	요리락 양념 소불고기 (냉장)	현재 별점 4.6점, 리뷰 80641개를 가진 요리락 양념 소불고기 (냉장)! 지금 쿠팡에서 더 저렴하고 다양한 소불고기 제품들을 확인해보세요.	10	미트뱅크	18990.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/960288815448506-25147803-3bcf-4379-99e1-86daab566fe1.jpg	COUPANG	https://www.coupang.com/vp/products/195039890?itemId=559927163&vendorItemId=4470982640&sourceType=cmgoms&subSourceType=cmgoms&omsPageId=170264&omsPageUrl=170264	4.6	80641	0	f	t	t	2026-06-02 07:59:25.74771	2026-06-02 07:59:25.74771	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/960288815448506-25147803-3bcf-4379-99e1-86daab566fe1.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/5595980980260-67df8cfb-f5ec-44d5-a360-ca0c25652239.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/5595971575741-267bccca-2d33-4add-af67-e51437b189c9.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/514826339894575-7122294c-5209-4272-9f27-b6cf01c8fc05.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2919059077144764-7edae70f-dbff-4a2a-9db8-480aae83eecd.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/341566484469497-220a7814-7c15-4e6b-ba3b-1eb93ac37a20.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/193076213050776-8683b3a9-fdf1-4ff5-87ca-d51d1f4db871.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/960329987853928-2dc48fff-d6e2-4b00-95bd-c4264d0ca14d.jpg,http://image11.coupangcdn.com/image/retail/images/690038009120223-99c56fbe-8101-4aaf-9a6e-ae14024768f1.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/103208933059489-7127c924-6ab9-4889-a5b8-2436c861edb7.jpg,http://image11.coupangcdn.com/image/retail/images/24825438086401-1939f84a-894d-4c04-84f5-1c21606a6623.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/36284189540772-b79071db-8d08-4082-b22d-37972e20d19b.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/341585618859116-53a3be0b-e575-493b-b776-38b5370e2bf1.jpg,http://image11.coupangcdn.com/image/retail/images/1056770024131040-466efd71-f3c4-49fc-93b3-fe6f2af0f7a6.jpg}	[]	[]
67	크리넥스 안심 천연펄프 키친타월, 120매, 4개	현재 별점 4.7점, 리뷰 90598개를 가진 크리넥스 안심 천연펄프 키친타월, 120매, 4개! 지금 쿠팡에서 더 저렴하고 다양한 롤키친타올 제품들을 확인해보세요.	10	크리넥스	3280.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/1409102308747777-9fd7bb52-7a7b-4ed6-beed-a4a3efb39e86.jpg	COUPANG	https://www.coupang.com/vp/products/8291072955?itemId=20249868293&vendorItemId=3000018202&sourceType=CAMPAIGN&campaignId=82&categoryId=115573&traceId=mpwdpg4w	4.7	90598	0	f	t	t	2026-06-02 08:31:58.823058	2026-06-02 08:31:58.823058	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/1409102308747777-9fd7bb52-7a7b-4ed6-beed-a4a3efb39e86.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/1068731212532-a0e58df3-a0ae-4980-a16f-ff1759c2ab42.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/69416354133025-e1552152-98b5-4dac-bc52-d53c92d1653a.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/66907712766123-8ecdff02-c7db-47af-8dbc-001db8435f60.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/69422576648572-a9ad8512-bdef-4c52-b16b-13ad5c79cbbc.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/69425758194704-6b6636b6-a1a4-4f94-a319-560ca115a9b9.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/69428159168094-40673982-d3d0-46b6-94c4-e6bc82a29eef.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/8461156906996-fd2cfbb3-2f90-41e4-b20c-aa4bf6bc9bb2.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/69444467245764-33ca6759-99f9-4246-ae4d-3b18d7e5b157.png,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/1157088216391-c6b08305-02e5-4198-887a-4fc89617b889.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2855924773989943-1557553a-e678-4294-a2f9-48c75f01983d.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1356137401556961-93199942-1cbe-41d5-bc6e-aa4041736518.jpg}	[]	[]
70	테스트 상품	\N	10	\N	10000.00	https://shop-phinf.pstatic.net/test.jpg	NAVER	https://smartstore.naver.com/test/products/123456	0.0	0	0	f	t	t	2026-06-04 09:52:14.238122	2026-06-04 09:52:14.238122	{}	[]	[]
71	김치사발면 86g, 6개	현재 별점 4.8점, 리뷰 153548개를 가진 김치사발면 86g, 6개! 지금 쿠팡에서 더 저렴하고 다양한 컵라면 제품들을 확인해보세요.	10	김치사발면	5180.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/6607/643570382c3681ecc235563aae8bd4426fd533552c3024abe5790a885d58.jpg	COUPANG	https://www.coupang.com/vp/products/86564?itemId=175470&vendorItemId=3000104081&sourceType=CAMPAIGN&campaignId=82&categoryId=194176&traceId=mpzd5qk4	4.8	153548	0	f	t	t	2026-06-04 10:39:54.553694	2026-06-04 10:39:54.553694	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/6607/643570382c3681ecc235563aae8bd4426fd533552c3024abe5790a885d58.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/393563161563594-53b39c45-6448-4fc8-b422-b814f287bb48.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/281162645845341-5ebfe461-803d-4c3a-b34e-ca856f4938f9.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/108502674146895-021f57b9-dabb-4267-a4b0-e74fcdd8be31.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/62232399530903-37fd0f14-67fc-4d32-ab7f-e6045d58714c.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1546850209605462-9375cd0f-2bbe-4d17-8397-5013370c1e5c.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/988658446518196-061e0602-31cd-4689-8040-3f9629e260e7.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1048623022326589-7104058e-d0a5-4d96-815e-241f92d829a0.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1048623087684293-5ff09962-b210-4ddb-a075-5b5e8f8e3710.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1048623133214249-c9cd0bc7-69f4-482b-8729-102eef3f78c2.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/1048623175953804-25166684-c85b-474b-b643-bd8ad03a44bb.png}	[]	[{"label": "제품명", "value": "컨텐츠 참조"}, {"label": "식품의 유형", "value": "컨텐츠참조"}, {"label": "생산자 및 소재지", "value": "컨텐츠 참조"}, {"label": "제조연월일, 소비기한 또는 품질유지기한", "value": "소비기한(또는 유통기한) : 2026년 07월 15일 이거나 그 이후인 상품"}, {"label": "포장단위별 내용물의 용량(중량), 수량", "value": "86g x 6개"}, {"label": "원재료명 및 함량", "value": "컨텐츠 참조"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ전자제품 특성상 정품 스티커가 제거되었거나, 설치 또는 사용 이후에 단순변심인 경우ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}]
72	하림 닭 통다리 (냉장), 1kg, 1개	현재 별점 4.8점, 리뷰 14623개를 가진 하림 닭 통다리 (냉장), 1kg, 1개! 지금 쿠팡에서 더 저렴하고 다양한 닭/오리고기 제품들을 확인해보세요.	10	하림	14900.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/6155460664205789-943634ea-8cd4-4a58-ab55-5c70805b078d.jpg	COUPANG	https://www.coupang.com/vp/products/7246303185?itemId=18422501224&vendorItemId=85564381094&sourceType=CATEGORY&categoryId=393660&traceId=mpzdfik0	4.8	14623	0	f	t	t	2026-06-04 10:47:32.759086	2026-06-04 10:47:32.759086	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/6155460664205789-943634ea-8cd4-4a58-ab55-5c70805b078d.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/286686000401855-189d6011-8d67-45e3-9a55-64c2b2544020.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2023/04/04/18/9/bfaf9f04-5e94-4d10-9e26-5f5cb108884c.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2023/04/04/18/0/17394f8c-efdf-4a7d-953e-e91348f4eeca.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/247584208619193-47f4e0c8-5d14-41db-b98b-fd3f3a51bcb9.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/286691176100890-bd9c12b6-3e81-4b8b-91b0-4cd3363dc650.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/616242474833310-6062f83d-6671-4831-a922-e3e2755d17f8.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2023/04/04/18/9/bfaf9f04-5e94-4d10-9e26-5f5cb108884c.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2023/04/04/18/0/17394f8c-efdf-4a7d-953e-e91348f4eeca.jpg,http://image11.coupangcdn.com/image/retail/images/690038009120223-99c56fbe-8101-4aaf-9a6e-ae14024768f1.png,http://image11.coupangcdn.com/image/retail/images/58302277773865-0dc836a0-91ac-4d8d-be31-39185d765d2e.jpg,https://thumbnail6.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2426122845903186-3d8eae36-b75e-45a7-afd7-b598dff42cb7.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/247597868571041-d5530546-4499-47ae-9008-b9e25ed5b5ba.jpg,http://image11.coupangcdn.com/image/retail/images/2444590514091920-32fe5ac1-6542-461d-a31b-2c75f21b9be4.jpg,http://image11.coupangcdn.com/image/retail/images/429188639716421-151025f8-e6e8-4ed4-abca-932b65cd26a0.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/417551135312346-f9d5faa4-c429-4edf-8ca6-b721e5cad89f.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/417554986968725-7ae918bf-9a1e-4f60-a89a-e303f48dd554.jpg,http://image11.coupangcdn.com/image/retail/images/2466774194091472-22c3fe1d-ca47-4272-b65e-ee2687971212.jpg}	[]	[{"label": "품목 또는 명칭", "value": "컨텐츠 참조"}, {"label": "포장단위별 내용물의 용량(중량),수량,크기", "value": "컨텐츠 참조"}, {"label": "생산자(수입자)", "value": "컨텐츠 참조"}, {"label": "원산지", "value": "컨텐츠 참조"}, {"label": "제조연월일, 소비기한 또는 품질유지기한", "value": "소비기한(또는 유통기한) : 2026년 06월 10일 이거나 그 이후인 상품제조년월일 : 2026년 06월 02일 이후인 제조상품"}, {"label": "세부 품목군별 표시사항", "value": "축산물 등급표시 : 해당 없음 / 이력번호 표시유무 : 이력번호 표시제품임"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ전자제품 특성상 정품 스티커가 제거되었거나, 설치 또는 사용 이후에 단순변심인 경우ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}]
69	피죤 초고농축 시그니쳐 섬유유연제 미스틱레인 리필	현재 별점 4.7점, 리뷰 373개를 가진 피죤 초고농축 시그니쳐 섬유유연제 미스틱레인 리필! 지금 쿠팡에서 더 저렴하고 다양한 액체섬유유연제 제품들을 확인해보세요.	10	피죤	10940.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/316301593712951-2742fc44-30dc-4f1c-8024-3743fdab9229.jpg	COUPANG	https://www.coupang.com/vp/products/9331500027?itemId=27896675606&searchId=f3a661088c41419b814c31f126025698&sourceType=brandstore_display_ads-carousel&storeId=136525&subSourceType=brandstore_display_ads-carousel&vendorId=A00130605&vendorItemId=94855575367	4.7	373	0	f	t	t	2026-06-04 09:46:37.648237	2026-06-04 10:48:47.779	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/316301593712951-2742fc44-30dc-4f1c-8024-3743fdab9229.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/396708665240111-6435b595-9fab-45a4-929e-32ed5feffc7f.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/343204750345899-e866baa4-386c-45d7-a623-756fed22c417.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2026/02/23/14/2/8a8decd9-7653-41ba-be37-4a4217c422d8.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/rs_quotation_api/7hvv8v2t/6fe4acd8f98046c58a7a6661ace4622c.jpg}	[{"label": "300ml × 10개", "price": 12250}, {"label": "1.3L × 1개입 × 1개", "price": 9600}, {"label": "1.3L × 1개입 × 2개", "price": 11900}, {"label": "1.3L × 1개입 × 4개", "price": 20230}, {"label": "1.3L × 1개입 × 6개", "price": 30340}, {"label": "1.3L × 1개입 × 8개", "price": 40450}, {"label": "1.3L × 1개입 × 10개", "price": 50560}, {"label": "1.3L × 1개입 × 12개", "price": 60670}]	[{"label": "품목 및 제품명", "value": "탈취제, 섬유유연제 / 초고농축 피죤 시그니처 미스틱레인"}, {"label": "용도(표백제의 경우 계열을 함께표시) 및 제형", "value": "탈취제 : 일반용 (물체용), 섬유유연제 : 섬유용, 신발용 / 액체형"}, {"label": "제조연월 및 유통기한 (유통기한의 경우 해당 없는 제품은 생략 가능)", "value": "본 상품은 해당 물류센터 직발송 상품인 관계로 해당 정보가 매번 변경되어 정확한 정보제공이 어렵습니다. 관련 사항은 쿠팡고객센터(1577-7011)로 문의 바랍니다."}, {"label": "중량∙용량∙매수∙크기", "value": "컨텐츠 참조, 2개"}, {"label": "효과,효능 (승인대상 제품에 한함)", "value": "해당없음"}, {"label": "수입자(수입제품에 한함), 제조국 및 제조사", "value": "컨텐츠 참조"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ전자제품 특성상 정품 스티커가 제거되었거나, 설치 또는 사용 이후에 단순변심인 경우ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}]
97	에프킬라 수성 에어로졸 살충제 무향, 500ml, 1개	현재 별점 4.7점, 리뷰 40818개를 가진 에프킬라 수성 에어로졸 살충제 무향, 500ml, 1개! 지금 쿠팡에서 더 저렴하고 다양한 모기/파리약 제품들을 확인해보세요.	10	\N	3700.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2026/04/06/15/9/d2422b9f-831b-4205-82f1-c1340551859e.jpg	COUPANG	https://www.coupang.com/vp/products/7311837070?itemId=28486095383&searchId=75205b0226db4676b14757785aeef606&sourceType=brandstore_display_ads-products&storeId=346&subSourceType=brandstore_display_ads-products&vendorId=A00344675&vendorItemId=95175259139	4.7	40818	0	f	t	t	2026-06-04 11:54:16.795472	2026-06-04 11:54:16.795472	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2026/04/06/15/9/d2422b9f-831b-4205-82f1-c1340551859e.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2026/04/06/15/0/c507122d-8271-4085-98fb-3d702c53b6d0.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2026/04/06/15/9/312bfb93-22bb-4901-9eb4-e94fb7776d22.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/2026/04/06/15/0/8fd41f8d-e7a7-4ff4-a4de-87599b6fca63.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/2026/04/06/15/1/9931e53d-bc59-49c4-ac6d-033ac97d4d4e.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/296085325867385-c0632be8-fbbf-4aa2-ad72-551e76e461ba.JPG,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/296097484462290-7b13fbc0-dfe4-4d24-be51-8b02a11f1d59.jpg}	[]	[{"label": "품목 및 제품명", "value": "살충제 / 에프킬라수성무향"}, {"label": "유통기한", "value": "유통기한 : 2027년 10월 26일 이거나 그 이후인 상품제조년월일 : 2024년 10월 27일 이후인 제조상품"}, {"label": "중량 또는 용량 및 표준사용량", "value": "컨텐츠 참조, 1개"}, {"label": "효과, 효능", "value": "모기, 파리, 화랑곡나방의 살충"}, {"label": "사용대상자 및 사용범위", "value": "일반사용자-다중이용시설/주거시설-실내"}, {"label": "수입자(수입제품에 한함), 제조국 및 제조사", "value": "컨텐츠 참조"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ전자제품 특성상 정품 스티커가 제거되었거나, 설치 또는 사용 이후에 단순변심인 경우ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}]
98	곱창파는청년들 소곱창 290g + 소스 60g 세트 (냉동), 1세트	현재 별점 4.6점, 리뷰 752개를 가진 곱창파는청년들 소곱창 290g + 소스 60g 세트 (냉동), 1세트! 지금 쿠팡에서 더 저렴하고 다양한 소불고기 제품들을 확인해보세요.	10	\N	16500.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/rs_quotation_api/4zbzfrqi/9400394bf9ec496a95279ab1e4fa7f55.jpg	COUPANG	https://www.coupang.com/vp/products/8339558632?itemId=24083016977&vendorItemId=91102573121&q=%EA%B3%B1%EC%B0%BD+%EB%B0%80%ED%82%A4%ED%8A%B8&searchId=e76f49da237912&sourceType=search&itemsCount=60&searchRank=7&rank=7&traceId=mpzfv6y4	4.6	752	0	f	t	t	2026-06-04 11:55:40.592012	2026-06-04 11:55:40.592012	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/rs_quotation_api/4zbzfrqi/9400394bf9ec496a95279ab1e4fa7f55.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/428940876098808-e1e6ba3c-0fc3-40cf-bc1b-9cc15017415b.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/rs_quotation_api/smg9ukyx/200deb0147734923bc04a18d613698e1.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/rs_quotation_api/umpk4qcb/2b0b6ab9fca441a7b9a56bb8441556b5.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/959444321497026-53c9327e-3e41-41fb-9e74-3c287bf9afab.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/33883954961885-a5aca935-4a92-4f3b-9d4c-147212082905.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/429016187622783-37f92460-9239-4222-89da-580418e38b20.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/465687043372948-423abd7f-34a3-487d-861c-c1b23ffabff9.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/retail/images/465782201692124-00f5d81e-478d-4308-98b7-a1d482cd2bb1.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/rs_quotation_api/smg9ukyx/200deb0147734923bc04a18d613698e1.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/rs_quotation_api/umpk4qcb/2b0b6ab9fca441a7b9a56bb8441556b5.jpg,http://image11.coupangcdn.com/image/retail/images/690038009120223-99c56fbe-8101-4aaf-9a6e-ae14024768f1.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/33895313333863-61eb3d75-1c0a-44e9-be3c-9c0c13ec723d.jpg,http://image11.coupangcdn.com/image/retail/images/144463781873024-f3d9a780-7a31-40eb-89a1-ce5a8daa34fc.png,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/429065002918456-a3863a8c-3b4d-4092-a7b4-345cbf58d617.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/465735844385597-344c8100-d939-421e-a69e-44917ab874b9.jpg,https://thumbnail.coupangcdn.com/thumbnails/remote/q89/image/retail/images/33990284394063-4e812f43-6f40-4d4a-a1ff-83c78a539296.jpg,http://image11.coupangcdn.com/image/retail/images/1056770024131040-466efd71-f3c4-49fc-93b3-fe6f2af0f7a6.jpg}	[]	[{"label": "제품명", "value": "컨텐츠 참조"}, {"label": "식품의 유형", "value": "컨텐츠 참조"}, {"label": "생산자 및 소재지", "value": "컨텐츠 참조"}, {"label": "제조연월일, 소비기한 또는 품질유지기한", "value": "소비기한(또는 유통기한) : 2027년 04월 13일 이거나 그 이후인 상품제조년월일 : 2026년 04월 14일 이후인 제조상품"}, {"label": "포장단위별 내용물의 용량(중량), 수량", "value": "컨텐츠 참조"}, {"label": "원재료명 및 함량", "value": "컨텐츠 참조"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ전자제품 특성상 정품 스티커가 제거되었거나, 설치 또는 사용 이후에 단순변심인 경우ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}]
99	베네치아 수제 바이올린 AM500, 4／4, 1개	쿠팡에서 베네치아 수제 바이올린 AM500, 4／4, 1개 구매하고 더 많은 혜택을 받으세요! 지금 할인중인 다른 기타 관악기 액세서리 제품도 바로 쿠팡에서 확인할 수 있습니다.	10	\N	950000.00	https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/1dcf/19468d373e35ddf0999ed75e2d442ed0112ff6d4785c4f26a72e26457950.jpg	COUPANG	https://www.coupang.com/vp/products/8388386802?itemId=24246150633&vendorItemId=91263109745&sourceType=srp_product_ads&clickEventId=8c2783f0-600c-11f1-8213-d5b3e3949087&korePlacement=15&koreSubPlacement=6&clickEventId=8c2783f0-600c-11f1-8213-d5b3e3949087&korePlacement=15&koreSubPlacement=6&traceId=mpzfxqv6	5.0	1	0	f	t	t	2026-06-04 11:57:39.750032	2026-06-04 11:57:39.750032	{https://thumbnail.coupangcdn.com/thumbnails/remote/492x492ex/image/vendor_inventory/1dcf/19468d373e35ddf0999ed75e2d442ed0112ff6d4785c4f26a72e26457950.jpg,http://image1.coupangcdn.com/image/vendor_inventory/b07b/f3cbe16935ac9d39044ec6f442c959272e317c36d63da48187a617f8103a.jpg}	[]	[{"label": "품명 및 모델명", "value": "상품 상세설명 참조"}, {"label": "크기", "value": "상품 상세설명 참조"}, {"label": "색상", "value": "상품 상세설명 참조"}, {"label": "재질", "value": "상품 상세설명 참조"}, {"label": "제품 구성", "value": "상품 상세설명 참조"}, {"label": "출시년월", "value": "상품 상세설명 참조"}, {"label": "의류/잡화/수입명품", "value": "⋅ 상품의 택(TAG) 및 라벨의 멸실 또는 훼손, 상품의 사용 또는 훼손, 구성품 누락으로 상품의 가치가 현저히 감소된 경우"}, {"label": "계절상품/식품/화장품", "value": "ㆍ신선/냉장/냉동 상품의 단순변심의 경우ㆍ뷰티 상품 이용 시 트러블(알러지, 붉은 반점, 가려움, 따가움)이 발생하는 경우,진료 확인서 및 소견서 등을 증빙하면 환불이 가능 (제반비용 고객부담)"}, {"label": "전자/가전/설치상품", "value": "ㆍ설치 또는 사용하여 재판매가 어려운 경우, 액정이 있는 상품의 전원을 켠 경우ㆍ상품의 시리얼 넘버 유출로 내장된 소프트웨어의 가치가 감소한 경우 (내비게이션, OS시리얼이 적힌 PMP)ㆍ홀로그램 등을 분리, 분실, 훼손하여 상품의 가치가 현저히 감소하여 재판매가 불가할 경우 (노트북, 데스크탑 PC 등)"}, {"label": "자동차용품", "value": "ㆍ상품을 개봉하여 장착한 이후 단순변심인 경우"}, {"label": "CD/DVD/GAME/BOOK", "value": "ㆍ복제가 가능한 상품의 포장 등을 훼손한 경우"}, {"label": "상호/대표자", "value": "대하뮤직 / 김대하"}, {"label": "사업장 소재지", "value": "서울특별시 종로구 삼일대로 428 2층 26호(낙원동, 낙원상가)"}, {"label": "e-mail", "value": "dkdyewq@gmail.com"}, {"label": "연락처", "value": "02-742-5869"}, {"label": "통신판매업 신고번호", "value": "2024-서울종로-1250"}, {"label": "사업자번호", "value": "205-19-81497"}, {"label": "구매안전 서비스", "value": "02-006-00042 서비스 가입사실 확인 >본 판매자는 고객님의 안전거래를 위해 관련 법률에 의거하여 쿠팡페이의 구매안전서비스를 적용하고 있습니다."}]
1	프리미엄 A4 복사용지 2500매 (1박스)	사무용품 · 더블에이 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	더블에이	23900.00	catalog/office_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000001	4.8	15420	0	t	f	t	2026-06-02 04:15:03.614052	2026-06-02 04:15:03.614052	{}	[]	[]
3	3단 서류 정리함 데스크 오거나이저	사무용품 · 오피스데포 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	오피스데포	18900.00	catalog/office_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000003	4.6	2140	15	f	f	t	2026-06-02 04:15:03.620975	2026-06-02 04:15:03.620975	{}	[]	[]
5	documents 클리어파일 A4 40매 10개입	사무용품 · 코멕스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	1	코멕스	12500.00	catalog/office_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000005	4.5	1320	0	f	f	t	2026-06-02 04:15:03.627945	2026-06-02 04:15:03.627945	{}	[]	[]
7	무선 키보드 마우스 콤보 세트	전자기기 · 로지텍 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	로지텍	49000.00	catalog/electronics_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000007	4.7	12300	0	t	f	t	2026-06-02 04:15:03.64004	2026-06-02 04:15:03.64004	{}	[]	[]
9	USB-C 멀티허브 7in1 도킹스테이션	전자기기 · 벨킨 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	벨킨	38900.00	catalog/electronics_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000009	4.6	3310	10	f	f	t	2026-06-02 04:15:03.647968	2026-06-02 04:15:03.647968	{}	[]	[]
11	웹캠 풀HD 1080p 회의용	전자기기 · 로지텍 정품. 로지픽이 선별한 B2B 추천 상품입니다.	2	로지텍	54000.00	catalog/electronics_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000011	4.5	1760	0	f	f	t	2026-06-02 04:15:03.65422	2026-06-02 04:15:03.65422	{}	[]	[]
13	사무실 캡슐 커피머신	가전 · 네스프레소 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	네스프레소	159000.00	catalog/appliances_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000013	4.8	8910	0	t	f	t	2026-06-02 04:15:03.662825	2026-06-02 04:15:03.662825	{}	[]	[]
15	초고속 전기포트 1.7L	가전 · 테팔 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	테팔	32900.00	catalog/appliances_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000015	4.6	11200	15	f	f	t	2026-06-02 04:15:03.668926	2026-06-02 04:15:03.668926	{}	[]	[]
17	전자레인지 23L 사무실 탕비실용	가전 · 삼성 정품. 로지픽이 선별한 B2B 추천 상품입니다.	3	삼성	89000.00	catalog/appliances_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000017	4.5	1980	0	f	t	t	2026-06-02 04:15:03.675277	2026-06-02 04:15:03.675277	{}	[]	[]
19	고급 핸드타월 페이퍼타월 6롤	생활용품 · 크리넥스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	크리넥스	16900.00	catalog/living_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000019	4.7	9210	0	f	f	t	2026-06-02 04:15:03.683205	2026-06-02 04:15:03.683205	{}	[]	[]
21	종이컵 6.5oz 1000개입 업소용	생활용품 · 휴비스 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	휴비스	18500.00	catalog/living_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000021	4.5	3120	0	f	f	t	2026-06-02 04:15:03.688254	2026-06-02 04:15:03.688254	{}	[]	[]
23	사무실 슬리퍼 논슬립 5켤레	생활용품 · 코지 정품. 로지픽이 선별한 B2B 추천 상품입니다.	4	코지	19900.00	catalog/living_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000023	4.3	870	0	f	t	t	2026-06-02 04:15:03.693425	2026-06-02 04:15:03.693425	{}	[]	[]
25	맥심 모카골드 커피믹스 200개입	식음료 · 동서식품 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	동서식품	24900.00	catalog/food_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000025	4.9	28400	0	t	f	t	2026-06-02 04:15:03.702573	2026-06-02 04:15:03.702573	{}	[]	[]
27	녹차 티백 100개입 탕비실용	식음료 · 오설록 정품. 로지픽이 선별한 B2B 추천 상품입니다.	5	오설록	15900.00	catalog/food_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000027	4.7	3340	15	f	f	t	2026-06-02 04:15:03.707071	2026-06-02 04:15:03.707071	{}	[]	[]
35	파티션 책상 가림막 3p 세트	가구/인테리어 · 오피스원 정품. 로지픽이 선별한 B2B 추천 상품입니다.	6	오피스원	67000.00	catalog/furniture_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000035	4.4	1340	0	f	t	t	2026-06-02 04:15:03.732846	2026-06-02 04:15:03.732846	{}	[]	[]
37	다목적 세정제 대용량 4L 2개	청소/위생 · 홈스타 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	홈스타	17900.00	catalog/cleaning_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000037	4.7	5420	0	f	f	t	2026-06-02 04:15:03.740704	2026-06-02 04:15:03.740704	{}	[]	[]
39	손소독제 500ml 펌프형 10개	청소/위생 · 애경 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	애경	29900.00	catalog/cleaning_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000039	4.6	11400	15	f	f	t	2026-06-02 04:15:03.746375	2026-06-02 04:15:03.746375	{}	[]	[]
41	초극세사 청소포 클리너 20매	청소/위생 · 3M 정품. 로지픽이 선별한 B2B 추천 상품입니다.	7	3M	9900.00	catalog/cleaning_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000041	4.4	1870	0	f	t	t	2026-06-02 04:15:03.751191	2026-06-02 04:15:03.751191	{}	[]	[]
43	안전장갑 코팅 작업용 10켤레	안전/산업 · 3M 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	3M	14900.00	catalog/safety_1.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000043	4.7	6320	0	f	f	t	2026-06-02 04:15:03.757781	2026-06-02 04:15:03.757781	{}	[]	[]
45	안전모 경량 작업용 헬멧	안전/산업 · 성안세이프 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	성안세이프	12900.00	catalog/safety_3.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000045	4.5	1420	10	f	f	t	2026-06-02 04:15:03.762773	2026-06-02 04:15:03.762773	{}	[]	[]
47	형광 안전조끼 메쉬 5벌	안전/산업 · 세이프티 정품. 로지픽이 선별한 B2B 추천 상품입니다.	8	세이프티	19900.00	catalog/safety_5.jpg	NAVER	https://smartstore.naver.com/logistore/products/1000047	4.4	760	0	f	t	t	2026-06-02 04:15:03.766851	2026-06-02 04:15:03.766851	{}	[]	[]
\.


ALTER TABLE public.products ENABLE TRIGGER ALL;

--
-- Data for Name: sourcing_records; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.sourcing_records DISABLE TRIGGER ALL;

COPY public.sourcing_records (id, product_id, keyword, catalog_price, lowest_price, lowest_title, lowest_mall, lowest_link, spread, spread_rate, result_count, results, created_by_user_id, created_at) FROM stdin;
1	\N	A4 복사용지 2500매	\N	11200.00	한국제지 밀크 A4 복사용지 75g 2500매, 1개	네이버	https://search.shopping.naver.com/catalog/51929474192	\N	\N	20	[{"link": "https://search.shopping.naver.com/catalog/51929474192", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_5192947/51929474192.20250717140020.jpg", "maker": "한국제지", "price": 11200, "title": "한국제지 밀크 A4 복사용지 75g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929292994", "brand": "삼성", "image": "https://shopping-phinf.pstatic.net/main_5192929/51929292994.20241213211130.jpg", "maker": "삼성전자", "price": 11720, "title": "삼성전자 삼성 SS페이퍼 A4 복사용지 75g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929210497", "brand": "한솔", "image": "https://shopping-phinf.pstatic.net/main_5192921/51929210497.20260107102834.jpg", "maker": "", "price": 13480, "title": "한솔 A4용지 75g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929303763", "brand": "삼성", "image": "https://shopping-phinf.pstatic.net/main_5192930/51929303763.20241224205507.jpg", "maker": "삼성전자", "price": 14007, "title": "삼성전자 삼성 SS페이퍼 A4용지 80g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929189596", "brand": "엑스포트", "image": "https://shopping-phinf.pstatic.net/main_5192918/51929189596.20241213205230.jpg", "maker": "", "price": 14220, "title": "엑스포트 A4용지 75g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929353762", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_5192935/51929353762.20250717135913.jpg", "maker": "한국제지", "price": 14380, "title": "한국제지 밀크 A4 복사용지 80g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929476193", "brand": "한솔카피", "image": "https://shopping-phinf.pstatic.net/main_5192947/51929476193.20241213220253.jpg", "maker": "한솔제지", "price": 14380, "title": "한솔제지 한솔카피 A4 복사용지 80g 2500매, 1개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929257361", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_5192925/51929257361.20250717140226.jpg", "maker": "한국제지", "price": 15160, "title": "한국제지 밀크 A4 복사용지 85g 2500매, 1개", "mallName": "네이버"}, {"link": "https://smartstore.naver.com/main/products/370256948", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_9523671/9523671306.7.jpg", "maker": "한국제지", "price": 15490, "title": "A4 용지 밀크 80g 2500매 1박스 A480G 복사용지", "mallName": "오피스하나"}, {"link": "https://smartstore.naver.com/main/products/4706524377", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_8225104/82251045328.2.jpg", "maker": "한국제지", "price": 15800, "title": "밀크 80g A4용지 A4복사용지 1박스 2500매 밀크지", "mallName": "A4용지"}, {"link": "https://search.shopping.naver.com/catalog/51929499842", "brand": "밀크", "image": "https://shopping-phinf.pstatic.net/main_5192949/51929499842.20250718150756.jpg", "maker": "한국제지", "price": 15800, "title": "한국제지 밀크 A4 복사용지 베이지 80g 2500매, 1개", "mallName": "네이버"}, {"link": "https://smartstore.naver.com/main/products/4366155023", "brand": "더블에이", "image": "https://shopping-phinf.pstatic.net/main_8191067/81910677184.7.jpg", "maker": "더블에이", "price": 21650, "title": "더블에이 80g 두꺼운 고급 A4용지 A4복사용지 1박스 2500매 더블A A4", "mallName": "A4용지"}, {"link": "https://search.shopping.naver.com/catalog/51929369652", "brand": "EXXO", "image": "https://shopping-phinf.pstatic.net/main_5192936/51929369652.20241213212229.jpg", "maker": "", "price": 29950, "title": "EXXO 큐트베어 A4 복사용지 75g 2500매, 2개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929257702", "brand": "EXXO", "image": "https://shopping-phinf.pstatic.net/main_5192925/51929257702.20241213205940.jpg", "maker": "", "price": 30900, "title": "EXXO A4 복사용지 75g 2500매, 2개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929583933", "brand": "EXXO", "image": "https://shopping-phinf.pstatic.net/main_5192958/51929583933.20241213221622.jpg", "maker": "엑소", "price": 31830, "title": "엑소 EXXO 큐트베어 A4 복사용지 80g 2500매, 2개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929476182", "brand": "하이브라이트", "image": "https://shopping-phinf.pstatic.net/main_5192947/51929476182.20241213220251.jpg", "maker": "APP", "price": 32400, "title": "APP 하이브라이트 A4 복사용지 80g 2500매, 2개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/59674422559", "brand": "", "image": "https://shopping-phinf.pstatic.net/main_5967442/59674422559.20260415120429.jpg", "maker": "무림제지", "price": 32750, "title": "무림제지 M Copy 민트 75g 복사용지, 2500매, 2개", "mallName": "네이버"}, {"link": "https://smartstore.naver.com/main/products/13337408527", "brand": "", "image": "https://shopping-phinf.pstatic.net/main_9088191/90881918859.jpg", "maker": "무림제지", "price": 33200, "title": "무림페이퍼 M Copy 엠카피 민트 75g A4용지 A4, 2500매, 2개", "mallName": "A4용지"}, {"link": "https://search.shopping.naver.com/catalog/51929201487", "brand": "", "image": "https://shopping-phinf.pstatic.net/main_5192920/51929201487.20241213205612.jpg", "maker": "무림제지", "price": 36240, "title": "무림제지 Mcopy 80g A4 복사용지 2500매, 2개", "mallName": "네이버"}, {"link": "https://search.shopping.naver.com/catalog/51929532141", "brand": "더블에이", "image": "https://shopping-phinf.pstatic.net/main_5192953/51929532141.20241213221241.jpg", "maker": "더블에이", "price": 39440, "title": "더블에이 A4용지 복사용지 80g 2500매, 2개", "mallName": "네이버"}]	4	2026-06-02 17:06:02.867928
\.


ALTER TABLE public.sourcing_records ENABLE TRIGGER ALL;

--
-- Name: agent_proposals_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.agent_proposals_id_seq', 22, true);


--
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_id_seq', 17, true);


--
-- Name: companies_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.companies_id_seq', 236, true);


--
-- Name: department_budgets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.department_budgets_id_seq', 20, true);


--
-- Name: departments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.departments_id_seq', 23, true);


--
-- Name: events_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.events_id_seq', 3, true);


--
-- Name: order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_items_id_seq', 297, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 292, true);


--
-- Name: products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.products_id_seq', 99, true);


--
-- Name: sourcing_records_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sourcing_records_id_seq', 1, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 238, true);


--
-- PostgreSQL database dump complete
--

\unrestrict 8z1SE3NQHf5GM1LNTUEP9Lwqb5FtCJ0cVIjz4P5I8m6MNCvn7WUw5DUnUrGzev0

