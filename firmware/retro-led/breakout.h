#pragma once
#include "config.h"
#include "rng.h"

struct Breakout {
    static constexpr int rows = 2, span = 5;
    uint8_t bricks[rows][WIDTH];
    int remaining, paddle, x, y, dx, dy;
    Rng rng;

    void reset(uint32_t seed) {
        rng.seed(seed);
        for (int r = 0; r < rows; ++r)
            for (int c = 0; c < WIDTH; ++c)
                bricks[r][c] = 1 + (c / 4 + r) % 4;
        remaining = rows * WIDTH;
        x = WIDTH / 2;
        y = HEIGHT - 2;
        paddle = x - span / 2;
        dx = rng.pick(2) ? 1 : -1;
        dy = -1;
    }

    bool step() {
        if (x + dx < 0 || x + dx >= WIDTH) dx = -dx;
        if (y + dy < 0) dy = 1;
        x += dx;
        if (rng.pick(5)) {
            if (x > paddle + span / 2 && paddle < WIDTH - span) ++paddle;
            else if (x < paddle + span / 2 && paddle > 0) --paddle;
        }
        int nextY = y + dy;
        if (nextY == HEIGHT - 1) {
            if (x < paddle || x >= paddle + span) return true;
            dy = -1;
        } else if (nextY < rows && bricks[nextY][x]) {
            bricks[nextY][x] = 0;
            dy = -dy;
            return --remaining == 0;
        } else y = nextY;
        return false;
    }
};
