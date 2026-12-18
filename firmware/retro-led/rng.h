#pragma once
#include <stdint.h>

struct Rng {
    uint32_t state;

    void seed(uint32_t value) { state = value ? value : 1; }

    int pick(int count) {
        state ^= state << 13;
        state ^= state >> 17;
        state ^= state << 5;
        return state % count;
    }
};
