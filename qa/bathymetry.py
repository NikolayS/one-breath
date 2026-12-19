"""Encode a numeric NOAA DEM subset for the offline game. No aerial imagery.

Fetch URL as a GeoTIFF first. Then run python3 qa/bathymetry.py path/to/file.tif.
Requires Pillow and NumPy. The source is a grid of NAVD 88 elevations in metres.
"""
from base64 import b64encode
from pathlib import Path
import sys
import numpy as np
from PIL import Image

URL = 'https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer/exportImage?bbox=-117.295,32.843,-117.246,32.876&bboxSR=4326&imageSR=4326&size=490,330&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&adjustAspectRatio=false&mosaicRule=%7B%22mosaicMethod%22%3A%22esriMosaicLockRaster%22%2C%22lockRasterIds%22%3A%5B174%5D%7D&f=image'
grid = Image.open(sys.argv[1])
assert grid.size == (490,330) and grid.mode == 'F'
assert np.allclose(grid.tag_v2[33550], (.0001,.0001,0))
assert np.allclose(grid.tag_v2[33922][-3:-1], (-117.295,32.876))
d = -np.asarray(grid)[90:310, 80:420]
assert np.isfinite(d).all() and np.max(d) < 500 and np.min(d) > -500
# Quarter-metre codes through the shallow shelf. Continue at one metre
# through the canyon. Code 0 includes all terrain above the reference plane.
encoded = np.rint(np.where(d<=32,4*d,128+(d-32))).clip(0,255).astype('uint8')
payload = b64encode(encoded.tobytes()).decode('ascii')
Path('docs/assets/san-diego-dem.js').write_text(
    '// NOAA NCEI San Diego 1/3 arc-second NAVD 88 DEM, reduced by qa/bathymetry.py.\n'
    "// https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem%3A3542\n"
    "export const elevation = '" + payload + "'\n")
