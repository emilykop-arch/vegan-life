"""Génère des images de code-barres EAN-13 pour le test navigateur (photo + flux caméra factice)."""
import sys
from PIL import Image, ImageDraw

L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011']
G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111']
R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100']
PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL']

def check_digit(d12):
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(d12))
    return str((10 - s % 10) % 10)

def bits(code):
    first, left, right = int(code[0]), code[1:7], code[7:]
    out = '101'
    for p, c in zip(PARITY[first], left):
        out += (L if p == 'L' else G)[int(c)]
    out += '01010'
    for c in right:
        out += R[int(c)]
    return out + '101'

def image(code, w=1280, h=720, module=6):
    b = bits(code)
    img = Image.new('RGB', (w, h), (235, 232, 225))
    d = ImageDraw.Draw(img)
    bw = len(b) * module
    x0, y0 = (w - bw) // 2, h // 2 - 120
    d.rectangle([x0 - 60, y0 - 30, x0 + bw + 60, y0 + 270], fill='white')
    for i, c in enumerate(b):
        if c == '1':
            d.rectangle([x0 + i * module, y0, x0 + (i + 1) * module - 1, y0 + 220], fill='black')
    return img

if __name__ == '__main__':
    d12, out = sys.argv[1], sys.argv[2]
    code = d12 + check_digit(d12)
    img = image(code)
    img.save(out + '.png')
    with open(out + '.mjpeg', 'wb') as f:
        for _ in range(10):
            import io
            buf = io.BytesIO(); img.save(buf, 'JPEG', quality=90); f.write(buf.getvalue())
    print(code)
