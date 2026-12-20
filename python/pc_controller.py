import cv2
import mediapipe as mp
import pyautogui
import math
import time
import sys
import subprocess

pyautogui.PAUSE = 0
pyautogui.FAILSAFE = False

SCREEN_W, SCREEN_H = pyautogui.size()

mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils
hands = mp_hands.Hands(max_num_hands=1, model_complexity=0, min_detection_confidence=0.7, min_tracking_confidence=0.65)

CAM_W, CAM_H = 640, 360
MARGIN_X, MARGIN_Y = 100, 70
SMOOTHING = 0.35

mode = "MOUSE"
smooth_x, smooth_y = SCREEN_W / 2, SCREEN_H / 2
last_click_time = 0
last_action_time = 0
prev_palm_x, prev_palm_y = None, None
prev_scroll_y = None
status_msg = "Ready"


def dist(p1, p2):
    return math.hypot(p1.x - p2.x, p1.y - p2.y)


def get_fingers_up(lm):
    wrist = lm[0]
    return {
        "thumb": dist(lm[4], lm[17]) > dist(lm[3], lm[17]) * 1.1,
        "index": dist(lm[8], wrist) > dist(lm[6], wrist) * 1.15,
        "middle": dist(lm[12], wrist) > dist(lm[10], wrist) * 1.15,
        "ring": dist(lm[16], wrist) > dist(lm[14], wrist) * 1.12,
        "pinky": dist(lm[20], wrist) > dist(lm[18], wrist) * 1.12,
    }


def set_volume(percent):
    percent = max(0, min(100, int(percent)))
    if sys.platform == "darwin":
        subprocess.Popen(["osascript", "-e", f"set volume output volume {percent}"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def map_range(val, in_min, in_max, out_min, out_max):
    val = max(in_min, min(in_max, val))
    return (val - in_min) * (out_max - out_min) / (in_max - in_min) + out_min


cap = cv2.VideoCapture(0)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, CAM_W)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, CAM_H)

while True:
    ok, frame = cap.read()
    if not ok:
        break

    frame = cv2.flip(frame, 1)
    h, w, _ = frame.shape
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    result = hands.process(rgb)
    now = time.time()

    if mode == "MOUSE":
        cv2.rectangle(frame, (MARGIN_X, MARGIN_Y), (w - MARGIN_X, h - MARGIN_Y), (248, 189, 56), 2)

    if result.multi_hand_landmarks:
        lm = result.multi_hand_landmarks[0].landmark
        mp_draw.draw_landmarks(frame, result.multi_hand_landmarks[0], mp_hands.HAND_CONNECTIONS)
        f = get_fingers_up(lm)

        index_x, index_y = lm[8].x * w, lm[8].y * h
        palm_x, palm_y = lm[9].x, lm[9].y
        pinch = dist(lm[4], lm[8])
        right_pinch = dist(lm[4], lm[12])

        if mode == "MOUSE":
            if f["index"] and f["middle"] and f["ring"] and f["pinky"]:
                status_msg = "PAUSED"
                prev_scroll_y = None
            elif f["index"] and f["middle"] and not f["ring"]:
                if prev_scroll_y is not None:
                    dy = lm[8].y - prev_scroll_y
                    if abs(dy) > 0.01:
                        pyautogui.scroll(int(-dy * 120))
                        status_msg = "SCROLLING"
                prev_scroll_y = lm[8].y
            elif f["index"]:
                prev_scroll_y = None
                tx = map_range(index_x, MARGIN_X, w - MARGIN_X, 0, SCREEN_W)
                ty = map_range(index_y, MARGIN_Y, h - MARGIN_Y, 0, SCREEN_H)
                smooth_x = smooth_x + (tx - smooth_x) * SMOOTHING
                smooth_y = smooth_y + (ty - smooth_y) * SMOOTHING
                pyautogui.moveTo(smooth_x, smooth_y)

                if pinch < 0.045 and (now - last_click_time > 0.35):
                    pyautogui.click()
                    last_click_time = now
                    status_msg = "LEFT CLICK"
                elif right_pinch < 0.045 and (now - last_click_time > 0.45):
                    pyautogui.rightClick()
                    last_click_time = now
                    status_msg = "RIGHT CLICK"
                else:
                    status_msg = "MOVING"

        elif mode == "GAME":
            if prev_palm_x is not None and (now - last_action_time > 0.28):
                dx = palm_x - prev_palm_x
                dy = palm_y - prev_palm_y
                if abs(dx) > 0.085 and abs(dx) > abs(dy):
                    key = "right" if dx > 0 else "left"
                    pyautogui.press(key)
                    status_msg = "KEY: " + key.upper()
                    last_action_time = now
                elif abs(dy) > 0.075 and abs(dy) > abs(dx):
                    key = "up" if dy < 0 else "down"
                    pyautogui.press(key)
                    status_msg = "KEY: " + key.upper()
                    last_action_time = now
                elif not f["index"] and not f["middle"] and not f["ring"] and not f["pinky"]:
                    pyautogui.press("down")
                    status_msg = "SLIDE (DOWN)"
                    last_action_time = now + 0.15

        elif mode == "MEDIA":
            if f["thumb"] and f["index"] and not f["middle"] and not f["ring"]:
                vol = map_range(pinch, 0.03, 0.22, 0, 100)
                set_volume(vol)
                status_msg = f"VOLUME: {int(vol)}%"
            elif prev_palm_x is not None and (now - last_action_time > 0.5):
                dx = palm_x - prev_palm_x
                if abs(dx) > 0.11:
                    key = "right" if dx > 0 else "left"
                    pyautogui.press(key)
                    status_msg = "SEEK: " + key.upper()
                    last_action_time = now
                elif not f["index"] and not f["middle"] and not f["ring"] and not f["pinky"]:
                    pyautogui.press("space")
                    status_msg = "PLAY / PAUSE"
                    last_action_time = now + 0.5

        prev_palm_x, prev_palm_y = palm_x, palm_y
    else:
        prev_palm_x, prev_palm_y = None, None
        prev_scroll_y = None
        status_msg = "Show hand..."

    cv2.rectangle(frame, (0, 0), (w, 40), (18, 24, 38), -1)
    cv2.putText(frame, f"MODE: {mode} | {status_msg}", (14, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (56, 189, 248), 2)
    cv2.putText(frame, "[1] Mouse  [2] Game  [3] Media  [Q] Quit", (14, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (203, 213, 225), 1)
    cv2.imshow("AirBoard PC Controller", frame)

    key = cv2.waitKey(1) & 0xFF
    if key == ord("1"): mode = "MOUSE"
    elif key == ord("2"): mode = "GAME"
    elif key == ord("3"): mode = "MEDIA"
    elif key == ord("q"): break

cap.release()
cv2.destroyAllWindows()