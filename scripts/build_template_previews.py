#!/usr/bin/env python3
"""
Promotes Owner-confirmed GOLD classics (including VID_20261226_8911 02:04 Sóng Xoa)
into 00_BO_CLIP_GOLD_CHUAN_MAU/ (NTFS hardlinks = 0 MB extra space),
extracts 360x640 WebP posters into prototype-v2/style-previews/templates/ (<= 35 KB each)
and 6.5s muted local loops into 00_BO_CLIP_GOLD_CHUAN_MAU/_template_loops/.
"""
import json
import os
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WS = Path(r"D:\_CLAUDE_CODEX_Anti\nhân bản video_creative hook")
LIB = WS / "local-media-output" / "_THU_VIEN_VIDEO_THANH_PHAM"
GOLD_DIR = LIB / "00_BO_CLIP_GOLD_CHUAN_MAU"
LOOPS_DIR = GOLD_DIR / "_template_loops"
PREV_DIR = WS / "prototype-v2" / "style-previews" / "templates"
for d in (GOLD_DIR, LOOPS_DIR, PREV_DIR):
    d.mkdir(parents=True, exist_ok=True)


def main():
    gold_sources = [
        ("01_GOLD_8803_Drama_2m02_BaThangSuaQuan.mp4", LIB / "01_Phim_Ngan_Sai_Gon_B1_v160" / "00_FULL_2MIN_B1_GOLD_MASTER_CoPhuDe_VID_20261225_8803.mp4"),
        ("02_GOLD_8911_SongXoa_ReviewGiaDinh_2m04_OwnerConfirmed.mp4", LIB / "04_San_Pham_Luoc_SongXoa" / "04_Review2Min_PAB_MidPremium_CoPhuDe_VID_20261226_8911.mp4"),
        ("02b_GOLD_8912_SongXoa_ReviewGiaDinh_2m04_CleanNoSub.mp4", LIB / "04_San_Pham_Luoc_SongXoa" / "04b_Review2Min_PAB_MidPremium_KhongPhuDe_VID_20261226_8912.mp4"),
        ("03_GOLD_9091_SongXoa_ReviewV23_1m46_AnReborn.mp4", LIB / "04_San_Pham_Luoc_SongXoa" / "11_ReviewV23_AnReborn_Rule22AC_85mmBox_BlankLid_CoPhuDe_VID_20261227_9091.mp4"),
        ("04_GOLD_9201_Guasha304_BeautyV4_2K_2m04.mp4", LIB / "05_San_Pham_Guasha_SongVuot" / "02_BeautyRoutine3Buoc_V4_2K_UltraSharp_CoPhuDe_VID_20261228_9201.mp4"),
        ("05_GOLD_9510_Guasha304_AffiliateTrueCam_2K_58s.mp4", LIB / "05_San_Pham_Guasha_SongVuot" / "05_GOLD_V52_TrueCamera_60s_2K_DryMatte_OutdoorSFX_BTS_VID_20261230_9510.mp4"),
        ("06_GOLD_9621_Guasha304_Viral2m30_2K_8803Parity.mp4", LIB / "05_San_Pham_Guasha_SongVuot" / "06_GOLD_V62_Viral2m30_2K_8803Parity_DaNutDoi7h15_Subbed_VID_20261230_9621.mp4"),
    ]
    for dst_name, src in gold_sources:
        assert src.exists(), f"Missing GOLD source: {src}"
        dst = GOLD_DIR / dst_name
        if dst.exists():
            dst.unlink()
        os.link(src, dst)
    print(f"GOLD_SHOWCASE_HARDLINKED: {len(gold_sources)} files -> {GOLD_DIR}")

    man_p = LIB / "library_manifest.json"
    man = json.loads(man_p.read_text(encoding="utf-8"))
    for cat in man.get("categories", []):
        for f in cat.get("files", []):
            fn = f.get("filename", "")
            if "VID_20261226_8911" in fn:
                f["status"] = "GOLD OWNER-CONFIRMED (30/12/2026 · 02:04)"
                f["goldShowcasePath"] = str(GOLD_DIR / "02_GOLD_8911_SongXoa_ReviewGiaDinh_2m04_OwnerConfirmed.mp4")
            elif "VID_20261226_8912" in fn:
                f["status"] = "GOLD OWNER-CONFIRMED CLEAN NOSUB (30/12/2026 · 02:04)"
                f["goldShowcasePath"] = str(GOLD_DIR / "02b_GOLD_8912_SongXoa_ReviewGiaDinh_2m04_CleanNoSub.mp4")
    man_p.write_text(json.dumps(man, indent=2, ensure_ascii=False), encoding="utf-8")

    # Extract real 360x640 WebP posters + 6.5s muted local loops from real GOLD/Sample videos
    real_extracts = [
        ("tpl_01_drama_8803", LIB / "01_Phim_Ngan_Sai_Gon_B1_v160" / "00_FULL_2MIN_B1_GOLD_MASTER_CoPhuDe_VID_20261225_8803.mp4", 8.5, 0.5, 6.5),
        ("tpl_03_sunhouse_8921", LIB / "04_San_Pham_Luoc_SongXoa" / "04_SUNHOUSE_T3_45s_FullBadgeSub_VID_20261226_8921.mp4", 6.0, 0.5, 6.5),
        ("tpl_05_affiliate_9510", LIB / "05_San_Pham_Guasha_SongVuot" / "05_GOLD_V52_TrueCamera_60s_2K_DryMatte_OutdoorSFX_BTS_VID_20261230_9510.mp4", 5.5, 0.5, 6.5),
        ("tpl_06_home_8911", LIB / "04_San_Pham_Luoc_SongXoa" / "04_Review2Min_PAB_MidPremium_CoPhuDe_VID_20261226_8911.mp4", 2.4, 0.5, 6.5),
        ("tpl_07_beauty_9621", LIB / "05_San_Pham_Guasha_SongVuot" / "06_GOLD_V62_Viral2m30_2K_8803Parity_DaNutDoi7h15_Subbed_VID_20261230_9621.mp4", 13.5, 0.5, 6.5),
        ("tpl_08_lovu_9061", LIB / "04_San_Pham_Luoc_SongXoa" / "08_Review2Min_LoVuV21_8803Sharp_Rule22AA_P4_T19_CoPhuDe_VID_20261227_9061.mp4", 9.0, 1.0, 6.5),
    ]
    for slug, mp4, frame_s, loop_s, loop_d in real_extracts:
        tmp_png = LOOPS_DIR / f"{slug}_tmp.png"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-ss", f"{frame_s:.2f}", "-i", str(mp4), "-frames:v", "1", "-vf", "scale=360:640:flags=lanczos", str(tmp_png)],
            check=True,
        )
        out_webp = PREV_DIR / f"{slug}.webp"
        Image.open(tmp_png).convert("RGB").save(out_webp, "WEBP", quality=82)
        tmp_png.unlink(missing_ok=True)
        loop_mp4 = LOOPS_DIR / f"{slug}_loop.mp4"
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error", "-ss", f"{loop_s:.2f}", "-t", f"{loop_d:.2f}", "-i", str(mp4),
                "-an", "-vf", "scale=432:768:flags=lanczos,fps=24", "-c:v", "libx264", "-crf", "26",
                "-preset", "fast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(loop_mp4),
            ],
            check=True,
        )
        print(f"  REAL_PREVIEW {slug}: webp={out_webp.stat().st_size // 1024}KB | loop={loop_mp4.stat().st_size // 1024}KB")

    font_b = ImageFont.truetype(str(WS / "local-media-output" / "hf_c01_3d" / "assets" / "fonts" / "BeVietnamPro-700.ttf"), 25)
    font_m = ImageFont.truetype(str(WS / "local-media-output" / "songxoa_lovu_review_2min_v2" / "05_astra63_motion" / "fonts" / "BeVietnamPro-500.ttf"), 15)
    font_k = ImageFont.truetype(str(WS / "local-media-output" / "hf_c01_3d" / "assets" / "fonts" / "BeVietnamPro-700.ttf"), 14)

    reg = json.loads((WS / "integrations" / "video-templates-v2.json").read_text(encoding="utf-8"))
    palette = {
        "tpl_00_auto": ((16, 46, 68), (8, 22, 34), (56, 212, 188)),
        "tpl_02_tvc_agency": ((30, 50, 38), (12, 20, 15), (144, 232, 168)),
        "tpl_04_comedy_wit": ((60, 34, 52), (22, 12, 19), (242, 164, 204)),
        "tpl_09_shop_owner": ((62, 46, 32), (22, 16, 11), (246, 196, 128)),
        "tpl_10_live_demo": ((60, 34, 38), (22, 12, 14), (248, 156, 144)),
        "tpl_11_kitchen_tips": ((38, 56, 38), (15, 22, 15), (168, 232, 156)),
        "tpl_12_comment_reply": ((32, 52, 66), (13, 21, 27), (138, 214, 250)),
        "tpl_13_split_proof": ((28, 56, 48), (11, 22, 19), (122, 236, 196)),
        "tpl_14_counter_single": ((42, 48, 58), (16, 19, 24), (186, 204, 226)),
        "tpl_15_pov_hands": ((64, 50, 34), (24, 18, 12), (242, 206, 146)),
        "tpl_16_offer_stack": ((64, 46, 24), (24, 17, 9), (252, 202, 108)),
    }
    for tpl in reg["templates"]:
        stem = Path(tpl["ui"]["posterPath"]).stem
        out_webp = PREV_DIR / f"{stem}.webp"
        if out_webp.exists():
            continue
        c1, c2, acc = palette.get(stem, ((32, 40, 52), (14, 18, 24), (160, 210, 240)))
        im = Image.new("RGB", (360, 640), c2)
        dr = ImageDraw.Draw(im)
        for y in range(640):
            t = y / 639.0
            col = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3))
            dr.line([(0, y), (360, y)], fill=col)
        dr.rounded_rectangle([20, 22, 134, 134], radius=14, fill=(14, 18, 24), outline=acc, width=2)
        dr.text((34, 66), "S0 INSET", fill=acc, font=font_k)
        dr.rounded_rectangle([20, 396, 340, 612], radius=18, fill=(12, 15, 20), outline=(65, 76, 92), width=1)
        dr.text((36, 414), f"{tpl['code']} · {tpl['pillar']} · {tpl['track']}", fill=acc, font=font_k)
        words, lines, cur = tpl["ui"]["title"].split(), [], ""
        for w in words:
            cand = (cur + " " + w).strip()
            if dr.textbbox((0, 0), cand, font=font_b)[2] <= 290:
                cur = cand
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        yt = 444
        for ln in lines[:3]:
            dr.text((36, yt), ln, fill=(246, 248, 250), font=font_b)
            yt += 34
        dr.text((36, 568), f"{tpl['durationRangeS'][0]}-{tpl['durationRangeS'][1]}s  /  G1-G5 Locked", fill=(190, 202, 214), font=font_m)
        im.save(out_webp, "WEBP", quality=84)
    print(f"ALL_17_WEBP_POSTERS_READY: {len(list(PREV_DIR.glob('*.webp')))} files in {PREV_DIR}")


if __name__ == "__main__":
    main()
