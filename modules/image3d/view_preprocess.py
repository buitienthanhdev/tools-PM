from PIL import Image


def square_view(image: Image.Image) -> Image.Image:
    """Pad an RGBA view to square without stretching, centering its visible subject."""
    rgba = image.convert("RGBA")
    width, height = rgba.size
    side = max(width, height)
    if width == height:
        return rgba

    bbox = rgba.getchannel("A").getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        offset_x = (side - (x1 - x0)) // 2 - x0
        offset_y = (side - (y1 - y0)) // 2 - y0
    else:
        offset_x = (side - width) // 2
        offset_y = (side - height) // 2

    source_left = max(0, -offset_x)
    source_top = max(0, -offset_y)
    source_right = min(width, side - offset_x)
    source_bottom = min(height, side - offset_y)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    if source_left < source_right and source_top < source_bottom:
        cropped = rgba.crop((source_left, source_top, source_right, source_bottom))
        square.alpha_composite(
            cropped,
            (source_left + offset_x, source_top + offset_y),
        )
        cropped.close()
    rgba.close()
    return square
