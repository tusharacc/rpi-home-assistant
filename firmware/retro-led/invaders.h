#pragma once
#include "config.h"
#include "rng.h"

struct Invaders {
    static constexpr int count = 8;
    int enemies[count], row, direction, ship, tick;
    int shotX, shotY, bombX, bombY;
    Rng rng;

    void reset(uint32_t seed) {
        rng.seed(seed);
        for (int i = 0; i < count; ++i) enemies[i] = 2 + i * 4;
        direction = 1;
        row = tick = 0;
        ship = WIDTH / 2;
        shotY = bombY = -1;
    }

    bool hit() {
        if (shotY != row) return false;
        int remaining = 0;
        for (int &enemy : enemies) {
            if (enemy == shotX) {
                enemy = -1;
                shotY = -1;
            }
            if (enemy >= 0) ++remaining;
        }
        return remaining == 0;
    }

    bool step() {
        if (++tick % 9 == 0) {
            bool edge = false;
            for (int x : enemies)
                if (x >= 0 && (x + direction < 0 || x + direction >= WIDTH)) edge = true;
            if (edge) {
                direction = -direction;
                if (++row == HEIGHT - 1) return true;
            } else {
                for (int &x : enemies) if (x >= 0) x += direction;
            }
            if (hit()) return true;
        }
        int target = ship, closest = WIDTH;
        for (int x : enemies) {
            if (x < 0) continue;
            int distance = x > ship ? x - ship : ship - x;
            if (distance < closest) {
                closest = distance;
                target = x;
            }
        }
        ship += (target > ship) - (target < ship);
        if (shotY >= 0) --shotY;
        else if (ship == target) {
            shotX = ship;
            shotY = HEIGHT - 2;
        }
        if (hit()) return true;
        if (bombY >= 0) ++bombY;
        else {
            int x = enemies[rng.pick(count)];
            if (x >= 0) {
                bombX = x;
                bombY = row + 1;
            }
        }
        if (bombY == HEIGHT - 1) {
            bombY = -1;
            return bombX == ship;
        }
        return false;
    }
};
