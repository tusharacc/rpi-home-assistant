#include <cassert>
#include "mapping.h"
#include "scheduler.h"
#include "snake.h"
#include "pong.h"
#include "breakout.h"
#include "life.h"
#include "invaders.h"

void testMapping() {
    bool seen[320] = {};
    assert(PANEL_ORDER_REVERSED && !FLIP_Y && !FLIP_X_IN_PANEL);
    for (int y = 0; y < 8; ++y) {
        for (int x = 0; x < 40; ++x) {
            int index = xyToIndex(x,y);
            assert(index >= 0 && index < 320 && !seen[index]);
            seen[index] = true;
            assert(index / 64 == 4 - x / 8);
            assert(index % 64 == y * 8 + x % 8);
        }
    }
    assert(xyToIndex(0,0) == 256 && xyToIndex(39,7) == 63);
    assert(xyToIndex(-1,0) == -1 && xyToIndex(40,0) == -1);
    assert(xyToIndex(0,-1) == -1 && xyToIndex(0,8) == -1);
}

void testScheduler() {
    Scheduler s;
    assert(s.brightness == 5);
    for (int i = 0; i < 100; ++i) s.adjust(1);
    assert(s.brightness == 40);
    for (int i = 0; i < 100; ++i) s.adjust(-1);
    assert(s.brightness == 1);
    assert(!s.update(29999) && s.update(30000) && s.current == PONG);
    for (int n = 1; n <= 5; ++n) {
        s.lock(n);
        assert(s.current == n-1 && !s.update(90000));
    }
    s.resume(90000);
    assert(!s.update(119999) && s.update(120000) && s.current == SNAKE);
    s.resume(UINT32_MAX - 99);
    assert(!s.update(29899) && s.update(29900));
}

void testSnake() {
    Snake s{};
    s.reset(1);
    assert(s.blocked(-1,0) && s.blocked(WIDTH,0) && s.blocked(0,HEIGHT));
    assert(s.blocked(19,4));
    s.food = {21,4};
    assert(!s.step() && s.length == 4 && s.body[0].x == 21);
    assert(!s.blocked(s.food.x,s.food.y));
    s.body[0] = {0,0};
    s.body[1] = {1,0};
    s.body[2] = {1,1};
    s.body[3] = {0,1};
    memset(s.occupied, 0, sizeof s.occupied);
    s.occupied[0] = s.occupied[1] = 3;
    assert(s.step());
    s.reset(2);
    assert(s.length == 3 && !s.step());
    memset(s.occupied, 255, sizeof s.occupied);
    s.occupied[0] = 254;
    s.length = NUM_LEDS - 1;
    s.body[0] = {1,0};
    s.food = {0,0};
    assert(s.step() && s.length == NUM_LEDS);
}

void testPong() {
    Pong p{};
    p.reset(42);
    int games = 0;
    for (int i = 0; i < 10000; ++i) {
        bool over = p.step();
        for (int top : p.paddle) assert(top >= 0 && top + p.paddleHeight <= HEIGHT);
        assert(p.x >= 0 && p.x < WIDTH && p.y >= 0 && p.y < HEIGHT);
        if (over) {
            ++games;
            p.reset(i);
        }
    }
    assert(games > 0);
}

void testBreakout() {
    Breakout b{};
    b.reset(3);
    b.x = 9;
    b.y = 2;
    b.dx = 1;
    assert(b.bricks[1][10] && !b.step());
    assert(!b.bricks[1][10] && b.dy == 1 && b.remaining == 79);
    b.y = HEIGHT - 2;
    b.paddle = 0;
    assert(b.step());
}

void testLife() {
    Life l{};
    l.grid[0][3] = 14;
    assert(!l.step());
    assert(l.alive(2,2) && l.alive(3,2) && l.alive(4,2) && !l.alive(3,1));
    assert(!l.step() && l.grid[l.current][3] == 14);
    for (int i = 3; i <= 12; ++i) assert(l.step() == (i == 12));
    l = Life{};
    l.grid[0][1] = l.grid[0][2] = 6;
    assert(l.step() && l.grid[l.current][1] == 6);
    l = Life{};
    assert(l.step());
    l.reset(42);
    assert(l.generation == 0 && !l.step());
}

void testInvaders() {
    Invaders v{};
    v.reset(5);
    assert(!v.step() && v.ship == 19);
    v.tick = 8;
    assert(!v.step() && v.enemies[0] == 3);
    v.enemies[7] = WIDTH - 1;
    v.tick = 17;
    assert(!v.step() && v.direction == -1 && v.row == 1);
    v.reset(1);
    for (int &x : v.enemies) x = -1;
    v.enemies[0] = v.ship;
    assert(!v.step() && v.shotY == HEIGHT - 2);
    for (int i = 0; i < HEIGHT - 3; ++i) assert(!v.step());
    assert(v.step() && v.enemies[0] == -1);
    v.reset(1);
    v.bombX = v.ship - 1;
    v.bombY = HEIGHT - 2;
    assert(v.step());
}

int main() {
    testMapping();
    testScheduler();
    testSnake();
    testPong();
    testBreakout();
    testLife();
    testInvaders();
}
