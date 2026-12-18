#pragma once
#include <stdint.h>

constexpr int PANEL_W = 8, PANEL_H = 8, NUM_PANELS = 5;
constexpr int WIDTH = PANEL_W * NUM_PANELS, HEIGHT = PANEL_H;
constexpr int NUM_LEDS = WIDTH * HEIGHT;
constexpr int DATA_PIN = 4;
constexpr int DEFAULT_BRIGHTNESS = 5, MAX_BRIGHTNESS = 40;
constexpr uint32_t GAME_INTERVAL_MS = 30000;
constexpr bool PANEL_ORDER_REVERSED = true;
constexpr bool FLIP_Y = false;
constexpr bool FLIP_X_IN_PANEL = false;
