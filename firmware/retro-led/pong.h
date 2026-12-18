#pragma once
#include "config.h"
#include "rng.h"

struct Pong {
    static constexpr int paddleHeight = 3, limit = 3;
    int paddle[2], score[2], x, y, dx, dy;
    Rng rng;

    void serve() {
        x = WIDTH / 2;
        y = rng.pick(HEIGHT);
        dx = rng.pick(2) ? 1 : -1;
        dy = rng.pick(2) ? 1 : -1;
    }

    void reset(uint32_t seed) {
        rng.seed(seed);
        score[0] = score[1] = 0;
        paddle[0] = paddle[1] = (HEIGHT - paddleHeight) / 2;
        serve();
    }

    bool step() {
        if (y + dy < 0 || y + dy >= HEIGHT) dy = -dy;
        y += dy;
        for (int &top : paddle) {
            if (rng.pick(4) == 0) continue;
            if (y > top + 1 && top < HEIGHT - paddleHeight) ++top;
            else if (y < top + 1 && top > 0) --top;
        }
        x += dx;
        if (x == 0 || x == WIDTH - 1) {
            int side = x == 0 ? 0 : 1;
            if (y >= paddle[side] && y < paddle[side] + paddleHeight) dx = -dx;
            else {
                if (++score[1 - side] == limit) return true;
                serve();
            }
        }
        return false;
    }
};
