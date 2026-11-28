"""抓中油「主產品牌價」開放資料，寫入 prices.json（給 App 讀取）。"""
import json, sys, datetime, urllib.request
import xml.etree.ElementTree as ET

URL = 'https://vipmbr.cpc.com.tw/CPCSTN/ListPriceWebService.asmx/getCPCMainProdListPrice_XML'

def tag(e): return e.tag.split('}')[-1]

def grade(name):
    if '柴油' in name: return 'diesel'
    for g in ('92', '95', '98'):
        if g in name and '汽油' in name: return g
    return None

raw = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
out, eff = {}, None
for el in ET.fromstring(raw).iter():
    k = {tag(c): (c.text or '').strip() for c in el}
    name, price = k.get('產品名稱'), k.get('參考牌價_金額')
    if not name or not price: continue
    unit = k.get('計價單位', '')
    if unit and '公升' not in unit: continue
    g = grade(name)
    if g and g not in out:
        try: out[g] = float(price)
        except ValueError: continue
        eff = eff or (k.get('牌價生效日期') or '')[:10] or None

if '95' not in out:
    sys.exit('找不到 95 無鉛汽油牌價，保留舊的 prices.json')

tw = datetime.datetime.utcnow() + datetime.timedelta(hours=8)
out.update(updated=tw.strftime('%Y-%m-%d'), effective=eff)
json.dump(out, open('prices.json', 'w', encoding='utf-8'), ensure_ascii=False)
print(out)
