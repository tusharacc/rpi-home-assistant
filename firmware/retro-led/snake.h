#pragma once
#include "config.h"
#include "rng.h"
#include <string.h>

struct Snake {
    struct Point { int8_t x, y; };
    Point body[NUM_LEDS], food;
    uint8_t occupied[WIDTH];
    int length;
    Rng rng;

    bool blocked(int x, int y) const {
        return x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT ||
               (occupied[x] & (1u << y));
    }

    void placeFood() {
        // Pick a free cell by rank so even a nearly full board takes one scan.
        int rank = rng.pick(NUM_LEDS - length);
        for (int8_t x = 0; x < WIDTH; ++x)
            for (int8_t y = 0; y < HEIGHT; ++y)
                if (!blocked(x, y) && rank-- == 0) {
                    food = {x, y};
                    return;
                }
    }

    void reset(uint32_t seed) {
        rng.seed(seed);
        memset(occupied, 0, sizeof occupied);
        length = 3;
        for (int i = 0; i < length; ++i) {
            body[i] = {int8_t(WIDTH / 2 - i), HEIGHT / 2};
            occupied[body[i].x] = 1u << body[i].y;
        }
        placeFood();
    }

    bool step() {
        const Point directions[] = {{1,0}, {-1,0}, {0,1}, {0,-1}};
        int best = WIDTH + HEIGHT;
        Point next = body[0];
        for (Point d : directions) {
            int8_t x = body[0].x + d.x, y = body[0].y + d.y;
            if (blocked(x, y)) continue;
            int dx = food.x - x, dy = food.y - y;
            int distance = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
            if (distance < best) {
                best = distance;
                next = {x, y};
            }
        }
        if (best == WIDTH + HEIGHT) return true;
        if (best == 0) ++length;
        else {
            Point tail = body[length - 1];
            occupied[tail.x] &= ~(1u << tail.y);
        }
        memmove(body + 1, body, (length - 1) * sizeof(Point));
        body[0] = next;
        occupied[next.x] |= 1u << next.y;
        if (length == NUM_LEDS) return true;
        if (best == 0) placeFood();
        return false;
    }
};
