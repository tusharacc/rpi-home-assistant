#pragma once
#include "config.h"

inline int xyToIndex(int x, int y) {
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return -1;
    if (FLIP_Y) y = HEIGHT - 1 - y;
    int panel = x / PANEL_W;
    if (PANEL_ORDER_REVERSED) panel = NUM_PANELS - 1 - panel;
    int column = x % PANEL_W;
    if (FLIP_X_IN_PANEL) column = PANEL_W - 1 - column;
    return (panel * PANEL_H + y) * PANEL_W + column;
}
