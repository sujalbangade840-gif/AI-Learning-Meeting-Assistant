import math
from PIL import Image, ImageDraw

def create_pwa_icon(size, is_maskable=False):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background
    if is_maskable:
        # Full bleed background for maskable icons
        for y in range(size):
            factor = y / size
            r = int(15 * (1 - factor) + 30 * factor)
            g = int(23 * (1 - factor) + 27 * factor)
            b = int(42 * (1 - factor) + 75 * factor)
            draw.line([(0, y), (size, y)], fill=(r, g, b, 255))
    else:
        # Rounded squircle for standard icons
        corner_radius = int(size * 0.22)
        bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        bg_draw = ImageDraw.Draw(bg)
        for y in range(size):
            factor = y / size
            r = int(15 * (1 - factor) + 30 * factor)
            g = int(23 * (1 - factor) + 27 * factor)
            b = int(42 * (1 - factor) + 75 * factor)
            bg_draw.line([(0, y), (size, y)], fill=(r, g, b, 255))
        
        # Rounded mask
        mask = Image.new("L", (size, size), 0)
        mask_draw = ImageDraw.Draw(mask)
        mask_draw.rounded_rectangle([(0, 0), (size - 1, size - 1)], radius=corner_radius, fill=255)
        img.paste(bg, (0, 0), mask)
        draw = ImageDraw.Draw(img)

    # Scale factor
    scale = size / 512.0
    safe_margin = size * (0.15 if is_maskable else 0.05)
    cx, cy = size / 2, size / 2

    # Glowing outer circle / ring
    ring_radius = int(180 * scale)
    draw.ellipse(
        [(cx - ring_radius, cy - ring_radius), (cx + ring_radius, cy + ring_radius)],
        outline=(59, 130, 246, 140),
        width=max(2, int(6 * scale))
    )

    # Soundwave bars (left and right of mic)
    bars = [
        (-120, 50),
        (-80, 90),
        (-40, 130),
        (40, 130),
        (80, 90),
        (120, 50)
    ]
    for bx, bh in bars:
        x = cx + bx * scale
        h = bh * scale
        draw.line(
            [(x, cy - h / 2), (x, cy + h / 2)],
            fill=(96, 165, 250, 220),
            width=max(2, int(10 * scale))
        )

    # Central Microphone Capsule
    mic_w = int(44 * scale)
    mic_h = int(100 * scale)
    mic_top = int(cy - 65 * scale)
    draw.rounded_rectangle(
        [(cx - mic_w, mic_top), (cx + mic_w, mic_top + mic_h)],
        radius=int(22 * scale),
        fill=(255, 255, 255, 255),
        outline=(37, 99, 235, 255),
        width=max(2, int(4 * scale))
    )

    # Mic Stand Arc
    arc_r = int(60 * scale)
    arc_top = int(cy - 20 * scale)
    draw.arc(
        [(cx - arc_r, arc_top), (cx + arc_r, arc_top + arc_r * 2)],
        start=0,
        end=180,
        fill=(255, 255, 255, 255),
        width=max(2, int(8 * scale))
    )

    # Stand vertical stem & base
    stem_top = int(arc_top + arc_r)
    stem_len = int(35 * scale)
    draw.line(
        [(cx, stem_top), (cx, stem_top + stem_len)],
        fill=(255, 255, 255, 255),
        width=max(2, int(8 * scale))
    )
    base_w = int(45 * scale)
    draw.line(
        [(cx - base_w, stem_top + stem_len), (cx + base_w, stem_top + stem_len)],
        fill=(255, 255, 255, 255),
        width=max(2, int(8 * scale))
    )

    # AI Spark / Star in top right corner
    spark_x = cx + int(110 * scale)
    spark_y = cy - int(110 * scale)
    spark_r = int(24 * scale)
    draw.line([(spark_x - spark_r, spark_y), (spark_x + spark_r, spark_y)], fill=(245, 158, 11, 255), width=max(2, int(5 * scale)))
    draw.line([(spark_x, spark_y - spark_r), (spark_x, spark_y + spark_r)], fill=(245, 158, 11, 255), width=max(2, int(5 * scale)))

    return img

if __name__ == "__main__":
    out_dir = r"F:\USB Drive\AI-Learning-Meeting-Assistant\frontend\public"
    
    # Generate 192, 512, maskable, and apple touch icon
    icon192 = create_pwa_icon(192, is_maskable=False)
    icon192.save(f"{out_dir}\\icon-192.png", "PNG")
    
    icon512 = create_pwa_icon(512, is_maskable=False)
    icon512.save(f"{out_dir}\\icon-512.png", "PNG")
    
    icon_maskable192 = create_pwa_icon(192, is_maskable=True)
    icon_maskable192.save(f"{out_dir}\\icon-maskable-192.png", "PNG")

    icon_maskable512 = create_pwa_icon(512, is_maskable=True)
    icon_maskable512.save(f"{out_dir}\\icon-maskable-512.png", "PNG")
    
    apple_icon = create_pwa_icon(180, is_maskable=False)
    apple_icon.save(f"{out_dir}\\apple-touch-icon.png", "PNG")
    
    # Also save standard favicon
    fav = create_pwa_icon(64, is_maskable=False)
    fav.save(f"{out_dir}\\favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    
    print("PWA Icons generated successfully!")
