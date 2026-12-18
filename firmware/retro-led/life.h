#pragma once
#include "config.h"
#include "rng.h"
#include <string.h>

struct Life {
    // Each column packs eight cells so two generations fit on smaller boards.
    uint8_t grid[2][WIDTH];
    int current, generation;

    void reset(uint32_t seed) {
        Rng rng;
        rng.seed(seed);
        current = generation = 0;
        memset(grid, 0, sizeof grid);
        for (uint8_t &column : grid[0]) column = rng.pick(256);
    }

    bool alive(int x, int y) const {
        return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT &&
               (grid[current][x] & (1u << y));
    }

    bool step() {
        bool empty = true, same = true, repeats = generation > 0;
        for (int x = 0; x < WIDTH; ++x) {
            uint8_t column = 0;
            for (int y = 0; y < HEIGHT; ++y) {
                int neighbours = 0;
                for (int i = -1; i <= 1; ++i)
                    for (int j = -1; j <= 1; ++j)
                        if (i || j) neighbours += alive(x+i, y+j);
                if (neighbours == 3 || (neighbours == 2 && alive(x,y)))
                    column |= 1u << y;
            }
            empty &= column == 0;
            same &= column == grid[current][x];
            repeats &= column == grid[1-current][x];
            grid[1-current][x] = column;
        }
        current = 1 - current;
        ++generation;
        return empty || same || (repeats && generation >= 12) || generation >= 300;
    }
};
