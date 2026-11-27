import json
import sys
import cv2

def detect_face(image_path):
    img = cv2.imread(image_path)
    if img is None:
        return {"detected": False}

    h, w = img.shape[:2]
    if w == 0 or h == 0:
        return {"detected": False}

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.equalizeHist(gray)

    cascades = [
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml",
        cv2.data.haarcascades + "haarcascade_frontalface_alt2.xml",
    ]

    faces = []
    for c_path in cascades:
        clf = cv2.CascadeClassifier(c_path)
        found = clf.detectMultiScale(
            gray,
            scaleFactor=1.1,
            minNeighbors=4,
            minSize=(max(24, int(min(w, h) * 0.06)), max(24, int(min(w, h) * 0.06))),
        )
        if len(found) > 0:
            faces = found
            break

    if len(faces) == 0:
        return {"detected": False, "imgW": w, "imgH": h}

    # Pick the largest prominent face
    fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
    cx = ((fx + fw / 2.0) / w) * 100.0
    cy = ((fy + fh / 2.0) / h) * 100.0

    # Gentle zoom if face is small in frame (e.g. full-body shot)
    face_ratio = fw / float(w)
    if face_ratio < 0.14:
        zoom = 1.65
    elif face_ratio < 0.22:
        zoom = 1.35
    else:
        zoom = 1.0

    return {
        "detected": True,
        "x": int(fx),
        "y": int(fy),
        "w": int(fw),
        "h": int(fh),
        "imgW": int(w),
        "imgH": int(h),
        "cx": round(max(5.0, min(95.0, cx)), 2),
        "cy": round(max(5.0, min(90.0, cy)), 2),
        "zoom": zoom,
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"detected": False}))
        sys.exit(0)
    print(json.dumps(detect_face(sys.argv[1])))
