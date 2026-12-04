# Resizes a texture and writes it as WebP. Usage: tex.py <src> <out.webp> <size> <quality>
import sys
from PIL import Image
src,out,size,q=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
im=Image.open(src); im=im.convert('RGB')
if max(im.size)>size: im=im.resize((size,size),Image.LANCZOS)
im.save(out,'WEBP',quality=q,method=6)
