#pragma once
#include "config.h"

enum Game { SNAKE, PONG, BREAKOUT, LIFE, INVADERS, GAME_COUNT };

inline int clampBrightness(int value) {
    return value < 1 ? 1 : value > MAX_BRIGHTNESS ? MAX_BRIGHTNESS : value;
}

struct Scheduler {
    Game current = SNAKE;
    bool locked = false;
    uint32_t lastSwitch = 0;
    int brightness = clampBrightness(DEFAULT_BRIGHTNESS);

    void adjust(int delta) { brightness = clampBrightness(brightness + delta); }

    void lock(int number) {
        if (number < 1 || number > GAME_COUNT) return;
        current = Game(number - 1);
        locked = true;
    }

    void resume(uint32_t now) {
        locked = false;
        lastSwitch = now;
    }

    bool update(uint32_t now) {
        if (locked || now - lastSwitch < GAME_INTERVAL_MS) return false;
        current = Game((current + 1) % GAME_COUNT);
        lastSwitch = now;
        return true;
    }
};
