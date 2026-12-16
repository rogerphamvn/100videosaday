import json, re, collections, math, statistics, time, os

_HERE = os.path.dirname(os.path.abspath(__file__))
_FILTERS = os.path.join(_HERE, 'assets', 'filters.json')
IMAP = {}
if os.path.exists(_FILTERS):
    F = json.load(open(_FILTERS, encoding='utf-8'))['data']
    IMAP = {f"label_{x['id']}": x['value'] for x in F['industry']}

def map_industry(key):
    """label_xxx -> tên ngành; nếu không có bảng thì giữ nguyên key."""
    if not key:
        return 'Khác'
    return IMAP.get(key, key)

def norm(t):
    t = (t or '').lower()
    t = re.sub(r'https?://\S+', ' ', t)
    return t

def lang(t):
    t = t or ''
    vi = len(re.findall(r'[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹỵ]', t, re.I))
    if vi >= 2: return 'vi'
    if re.search(r'[\u4e00-\u9fff]', t): return 'zh'
    if re.search(r'[áéíóúñ¿¡]', t, re.I): return 'es'
    stripped = re.sub(r'https?://\S+', ' ', t)
    letters = re.findall(r'[^\W\d_]', stripped, re.UNICODE)
    ascii_letters = re.findall(r'[a-zA-Z]', stripped)
    if len(ascii_letters) >= 3 and (len(ascii_letters) / max(1, len(letters))) >= 0.7:
        return 'en'
    return 'other'

ANGLES = [
 dict(id='A1', name='Nỗi đau – gọi tên vấn đề', short='Problem callout',
      desc='Mở đầu bằng đúng nỗi đau khách đang chịu (mụn, thâm, mùi, mồ hôi, nhờn…) để khách thấy "nói về tôi".',
      kw=['mụn','thâm','sẹo','nám','tàn nhang','lỗ chân lông','nhờn','khô','bong tróc','rụng tóc','gàu','hôi','mùi','mồ hôi','ố vàng','ố bẩn','mệt mỏi','uể oải','đau','ngứa','viêm','kích ứng','béo','mập','lùn','xấu','đen','chảy xệ','lão hoá','nhăn','quầng thâm','nấm','hăm','rôm','sâu răng','hơi thở','táo bón','đầy hơi','đổ mồ hôi','hết mùi','bí bách','bết dính',
          '痛点','痘痘','黑头','脱发','异味','敏感肌','发黄','潮湿','发霉',
          'acne','odor','dandruff','dry skin']),
 dict(id='A2', name='Kết quả – Before/After', short='Proof of result',
      desc='Cho thấy kết quả thật sau khi dùng (sau 7/28 ngày, trước–sau, lột xác) — bằng chứng thay vì lời hứa.',
      kw=['kết quả','sau 7 ngày','sau 14 ngày','sau 28 ngày','sau 1 tháng','sau 2 tháng','sau 1 tuần','trước sau','before after','before/after','lột xác','thay đổi','hết hẳn','cải thiện','giảm hẳn','khỏi','sạch mụn','trắng hơn','mịn hơn','đẹp hơn','hiệu quả','thấy rõ','sau khi dùng','hết thâm','hết mụn','lấy lại','tự tin trở lại','cấp ẩm','mướt','căng bóng','đều màu','sáng da',
          '对比','前后对比','7天','14天','实测变化',
          'before and after','transformation','glow up']),
 dict(id='A3', name='Tò mò – bí mật / bất ngờ', short='Curiosity gap',
      desc='Mở vòng tò mò: bí quyết, sự thật, không ai nói, tại sao, hoá ra, sốc, lần đầu…',
      kw=['bí mật','bí quyết','không ai nói','tại sao','vì sao','hóa ra','hoá ra','thì ra','bất ngờ','sốc','shock','lần đầu','mẹo','trick','hack','sự thật','có biết','bạn có biết','99%','ít ai biết','không phải ai cũng biết','bất ngờ chưa','thật ra','sự thật là','cảnh báo','đừng để','ai cũng tưởng','nhiều người lầm tưởng','lý do',
          '秘密','真相','为什么','居然','原来',
          'secret','nobody tells you','why']),
 dict(id='A4', name='Review – trải nghiệm người thật', short='UGC review',
      desc='Người dùng thật tự nói: mình đã dùng, review thật, cảm nhận, có đáng mua, mua lần 2, chân ái.',
      kw=['review','rì viu','riviu','trải nghiệm','dùng thử','tôi đã','mình đã','em đã','cảm nhận','đánh giá','ổn không','có đáng','chân ái','hối hận','mua lần 2','mua lại','dùng hết','yêu thích','must have','favorite','yêu quá','thích lắm','dùng rồi mới biết','ai dùng cũng mê','đáng tiền','hời','review thật','chia sẻ thật',
          '测评','真实测评','亲测','回购','踩雷',
          'honest review','tried it','obsessed','worth it']),
 dict(id='A5', name='Chuyên gia – thương hiệu – khoa học', short='Authority / science',
      desc='Mượn uy tín: bác sĩ da liễu, chuyên gia, thương hiệu lớn, số 1, nghiên cứu, thành phần – nồng độ.',
      kw=['bác sĩ','bác sỹ','chuyên gia','da liễu','dược sĩ','bệnh viện','viện','nghiên cứu','lâm sàng','kiểm nghiệm','thương hiệu','hãng','số 1','top đầu','dermatologist','bs ','bác sĩ da liễu','tiến sĩ','thành phần','nồng độ','retinol','bha','aha','niacinamide','vitamin c','ceramide','b5','hyaluronic','spf','khoa học','được chứng minh','chứng nhận','chuẩn y khoa','chuyên khoa',
          '医生','专家','皮肤科','成分党','实验室',
          'clinical','lab tested']),
 dict(id='A6', name='Giá – ưu đãi – offer', short='Offer / price',
      desc='Đẩy mạnh giá và ưu đãi: giảm %, mua 1 tặng 1, freeship, voucher, combo, hạn sale.',
      kw=['giảm','sale','ưu đãi','khuyến mãi','freeship','miễn phí ship','mua 1 tặng 1','mua 2','tặng kèm','combo','giá','đồng','nghìn','ngàn','voucher','mã giảm','deal','rẻ','hời','chỉ từ','chỉ còn','hôm nay','số lượng giới hạn','tri ân','giá sốc','giá sập sàn','giảm sốc','giảm ngay','sale sốc','flash sale','quà tặng','tặng ngay',
          '优惠','折扣','秒杀','福利','买一送一','限时',
          'discount','promo']),
 dict(id='A7', name='So sánh – thay thế (us vs them)', short='Comparison',
      desc='Đặt cạnh đối thủ / cách cũ: so với, thay vì, tốt hơn, rẻ hơn, không cần… để chốt lợi thế.',
      kw=['vs','so với','thay vì','thay thế','so sánh','khác gì','đắt hơn','rẻ hơn','tốt hơn','hay hơn','hơn hẳn','không cần','thay cho','mà không','chỉ với','kém hơn','20.000','30.000','vượt trội',
          '对比','平替','吊打','别再买',
          'instead of','dupe','better than']),
 dict(id='A8', name='Cảnh báo – sợ hãi – đừng sai', short='Fear / warning',
      desc='Đánh vào sợ mất / sợ hại: cảnh báo, đừng làm sai, tác hại, nguy hiểm, hối hận.',
      kw=['nguy hiểm','đừng','chớ','cẩn thận','nguy cơ','tác hại','sai lầm','nếu không','hối hận','đừng bao giờ','bỏ ngay','tránh','sợ','độc','ung thư','hỏng','hại','tổn thương','xấu đi','nặng hơn','lây lan','âm thầm','bào mòn',
          '避雷','千万别','警告','危害','别再用',
          'stop using','warning','mistake','toxic']),
 dict(id='A9', name='Demo – cận cảnh – ASMR', short='Demo / sensory',
      desc='Cận cảnh thao tác/ kết cấu: thoa, xịt, nặn mụn, bóc, lau, bọt, âm thanh, thử nghiệm tại chỗ.',
      kw=['cận cảnh','thử nghiệm','test','demo','bóc','đắp','thoa','xịt','phun','lau','chà','bóp','nặn','blackhead','pimple','mụn đầu đen','móng','bọt','sủi bọt','asmr','âm thanh','tan chảy','thấm','bôi','rửa','gội','sấy','ủi','hút','thấm hút','thử ngay','thao tác','gỡ',
          '实拍','近景','拆箱','沉浸式','源头工厂','起泡',
          'unboxing','texture','close up','satisfying']),
 dict(id='A10', name='Trend – vibe – POV / meme', short='Trend / culture',
      desc='Bắt trend âm thanh, POV, biến hình, nhảy, meme — mua bằng văn hoá giải trí chứ không bằng công dụng.',
      kw=['pov','xu hướng','xuhuong','trend','vibe','nhạc','remix','biến hình','challenge','nhảy','dance','meme','hài','troll','capcut','nhạc nền','catch trend','bản hot','hot trend','nhạc hot','viral','x hướng','xu hướng mới',
          '剧情','反转','沉浸','热门',
          'trending','reels','aesthetic']),
 dict(id='A11', name='Thành phần – an toàn – tự nhiên', short='Safety / natural',
      desc='Trấn an bằng thành phần: thiên nhiên, lành tính, dịu nhẹ, không cồn, thuần chay, an toàn cho bà bầu/trẻ nhỏ.',
      kw=['tự nhiên','thiên nhiên','lành tính','an toàn','dịu nhẹ','không cồn','không hương liệu','thuần chay','vegan','organic','hữu cơ','thảo dược','thảo mộc','không gây kích ứng','cho bà bầu','trẻ em','không hóa chất','sạch','nguồn gốc','nhập khẩu','chính hãng','100%','tinh chất','chiết xuất',
          '天然','植物','温和','0添加','孕妇可用','无酒精',
          'natural','gentle','alcohol free']),
 dict(id='A12', name='Câu chuyện – nhân vật – đồng cảm', short='Story / relatability',
      desc='Kể chuyện một người: làm mẹ, sau sinh, tuổi 3x, gia đình, từng thiếu tự tin… để khán giả thấy mình trong đó.',
      kw=['câu chuyện','hồi đó','ngày xưa','đã từng','làm mẹ','mẹ đơn thân','em gái','con gái','gia đình','kể chuyện','tâm sự','trải lòng','mình từng','tuổi 3','tuổi 4','sinh xong','sau sinh','làm vợ','làm chồng','bà mẹ','hành trình','nỗi niềm','tự ti','thiếu tự tin',
          '故事','宝妈','产后','打工人','独居',
          'my story','postpartum','mom life','relatable']),
 dict(id='A13', name='Quà tặng – cảm xúc – dịp', short='Gifting / occasion',
      desc='Bán bằng cảm xúc và dịp: tặng người yêu, vợ, mẹ, 8/3, 20/10, Valentine, Tết, Giáng sinh, sinh nhật.',
      kw=['tặng quà','quà','lễ','8/3','20/10','20/11','valentine','giáng sinh','noel','tết','trung thu','người yêu','bạn gái','bạn trai','vợ','chồng','cho mẹ','tặng mẹ','kỷ niệm','sinh nhật','cưới','đám cưới','lời yêu','thổ lộ','tri ân','cảm ơn','yêu thương',
          '送礼','礼物','情人节','母亲节','生日',
          'gift idea','birthday gift']),
 dict(id='A14', name='Tiện lợi – nhanh – tức thì', short='Convenience / speed',
      desc='Bán sự tiện: 1 phút, 10 giây, bỏ túi, 2 trong 1, dùng là thấy ngay, giải pháp tức thì.',
      kw=['nhanh','1 phút','2 phút','5 phút','10 giây','30 giây','tiện lợi','gọn','dễ dùng','bỏ túi','cầm tay','tức thì','ngay lập tức','instantly','all-in-one','đa năng','2 in 1','2 trong 1','3 trong 1','không cần rửa','không cần','tiết kiệm','gọn nhẹ','xong ngay','làm được ngay','chỉ 1 bước',
          '1秒','方便','省时','便携','一键',
          '1 second','quick','effortless','portable']),
 dict(id='A15', name='Routine – quy trình – hướng dẫn', short='Routine / how-to',
      desc='Dạy cách dùng/kết hợp: routine sáng tối, các bước, dùng sao cho đúng, kết hợp với gì.',
      kw=['routine','quy trình','các bước','step','sáng tối','buổi sáng','buổi tối','hướng dẫn','cách dùng','dùng sao','kết hợp','serum','bước 1','bước 2','da dầu','da khô','da nhạy cảm','loại da','đúng cách','sai cách',
          '护肤步骤','流程','早晚','教程','正确用法',
          'morning routine','night routine','how to','tutorial']),
 dict(id='A16', name='Trải nghiệm – địa điểm – sự kiện', short='Experience / event',
      desc='Bán trải nghiệm: địa điểm, du lịch, quán, không khí lễ, show, phim, sự kiện.',
      kw=['địa điểm','check in','checkin','du lịch','quán','cà phê','homestay','khách sạn','resort','biển','núi','seoul','hàn quốc','nhật bản','show','concert','phim','truyện','sự kiện','lễ hội','chợ','đêm','sài gòn','hà nội','đà lạt','phú quốc',
          '打卡','探店','民宿','酒店','氛围感',
          'travel','hotel','aesthetic space']),
 dict(id='A17', name='Hài hước – giật gân – nhây', short='Humor / shock',
      desc='Gây cười, gây sốc, nhây: "quý vị ơi", xỉu, cú lừa, trời ơi, tình huống dở khóc dở cười.',
      kw=['hài hước','vui nhộn','troll','giật mình','cú lừa','trời ơi','xỉu','cười','lol','ha ha','haha','quý vị ơi','quý vị','dở khóc','dở cười','bất lực','xàm','nhây','khó hiểu','vô tri','khum',
          '搞笑','离谱','笑死','反转',
          'funny','plot twist','hilarious']),
 dict(id='A18', name='Chốt đơn – CTA trực tiếp', short='Direct CTA',
      desc='CTA thẳng vào đơn: nhắn tin, inbox, link giỏ hàng, nhấp, mua ngay, đặt hàng, shop, hotline.',
      kw=['inbox','nhắn tin','ib ','in b ','link','giỏ hàng','nhấp','bấm','mua ngay','đặt hàng','đặt ngay','shop','cửa hàng','liên hệ','hotline','zalo','chốt đơn','chốt ngay','lên đơn','order','săn ngay','bấm vào','nhấn vào','xem giỏ','để lại số','comment','cmt ','hộp thư',
          '小黄车','点击下方','下单','同款','评论区',
          'shop now','link in bio','comment below','order now']),
]

import functools
_CJK_RE = re.compile(r'[\u4e00-\u9fff]')

@functools.lru_cache(maxsize=4096)
def _rx(k):
    # token boundaries for short/single words; avoid requiring non-\w after trailing punctuation like '%'
    k = k.strip()
    esc = re.escape(k)
    pre = r'(?<![\w])' if re.match(r'\w', k[0]) else ''
    suf = r'(?![\w])' if re.match(r'\w', k[-1]) else ''
    return re.compile(pre + esc + suf)

def _match(k, t):
    k = k.strip()
    if not k: return False
    if _CJK_RE.search(k):
        return k in t
    if len(k) <= 3 or ' ' not in k:
        return bool(_rx(k).search(t))
    return k in t

def classify(title):
    t = norm(title)
    scores = {}
    for a in ANGLES:
        hits = sum(1 for k in a['kw'] if _match(k, t))
        if hits: scores[a['id']] = hits
    return scores

def win_score(ctr, like, ctrs, likes):
    # percentile ranks
    import bisect
    pct = bisect.bisect_left(ctrs, ctr) / max(1, len(ctrs))
    lpct = bisect.bisect_left(likes, like) / max(1, len(likes))
    return round(0.65 * pct + 0.35 * lpct, 4)

if __name__ == '__main__':
    rows = [json.loads(l) for l in open('win-angle/raw/tiktok_topads.jsonl', encoding='utf-8')]
    for r in rows:
        r['_lang'] = lang(r.get('ad_title',''))
        r['_industry'] = IMAP.get(r.get('industry_key',''), 'Khác')
        r['_labels'] = classify(r.get('ad_title',''))
    rows = [r for r in rows if r['_lang'] == 'vi' and (r.get('brand_name') or '').lower() not in ('tiktok','tiktok for business')]
    ctrs = sorted([r.get('ctr') or 0 for r in rows])
    likes = sorted([r.get('like') or 0 for r in rows])
    for r in rows:
        r['_win'] = win_score(r.get('ctr') or 0, r.get('like') or 0, ctrs, likes)
    covered = [r for r in rows if r['_labels']]
    print('vi rows', len(rows), 'classified', len(covered), round(len(covered)/len(rows)*100,1), '%')
    un = [r for r in rows if not r['_labels']]
    print('--- unclassified samples ---')
    for r in un[:25]: print('-', r['ad_title'][:110].replace('\n',' '))
    cnt = collections.Counter()
    for r in covered:
        for k in r['_labels']: cnt[k]+=1
    for a in ANGLES:
        n = cnt[a['id']]
        ex = [r for r in covered if a['id'] in r['_labels']]
        avgwin = statistics.mean([r['_win'] for r in ex]) if ex else 0
        print(a['id'], n, f"avgwin={avgwin:.3f}", a['name'])
