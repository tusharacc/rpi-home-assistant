#include <FastLED.h>
#include "mapping.h"
#include "scheduler.h"
#include "snake.h"
#include "pong.h"
#include "breakout.h"
#include "life.h"
#include "invaders.h"

CRGB leds[NUM_LEDS];
Scheduler scheduler;
union {
    Snake snake;
    Pong pong;
    Breakout breakout;
    Life life;
    Invaders invaders;
} game;

const uint16_t periods[GAME_COUNT] = {85, 45, 75, 175, 90};
uint32_t lastTick, flashUntil;
bool flashing;

void pixel(int x, int y, CRGB colour) {
    int index = xyToIndex(x, y);
    if (index >= 0) leds[index] = colour;
}

void render() {
    FastLED.clear();
    switch (scheduler.current) {
    case SNAKE: {
        const Snake &s = game.snake;
        for (int i = 0; i < s.length; ++i)
            pixel(s.body[i].x, s.body[i].y, i ? CRGB::Green : CRGB::White);
        pixel(s.food.x, s.food.y, CRGB::Red);
        break;
    }
    case PONG: {
        const Pong &p = game.pong;
        for (int side = 0; side < 2; ++side) {
            CRGB colour = side ? CRGB::Orange : CRGB::Cyan;
            for (int i = 0; i < Pong::paddleHeight; ++i)
                pixel(side ? WIDTH - 1 : 0, p.paddle[side] + i, colour);
            for (int i = 0; i < p.score[side]; ++i)
                pixel(WIDTH / 2 + (side ? i + 1 : -i - 2), 0, colour);
        }
        pixel(p.x, p.y, CRGB::White);
        break;
    }
    case BREAKOUT: {
        const Breakout &b = game.breakout;
        const CRGB colours[] = {CRGB::Black, CRGB::Red, CRGB::Gold, CRGB::Blue, CRGB::Magenta};
        for (int y = 0; y < Breakout::rows; ++y)
            for (int x = 0; x < WIDTH; ++x)
                pixel(x, y, colours[b.bricks[y][x]]);
        for (int i = 0; i < Breakout::span; ++i) pixel(b.paddle+i, HEIGHT-1, CRGB::Cyan);
        pixel(b.x, b.y, CRGB::White);
        break;
    }
    case LIFE:
        for (int x = 0; x < WIDTH; ++x)
            for (int y = 0; y < HEIGHT; ++y)
                if (game.life.alive(x,y)) pixel(x, y, CRGB::SpringGreen);
        break;
    case INVADERS: {
        const Invaders &v = game.invaders;
        for (int x : v.enemies) pixel(x, v.row, CRGB::Magenta);
        pixel(v.ship, HEIGHT-1, CRGB::Cyan);
        if (v.shotY >= 0) pixel(v.shotX, v.shotY, CRGB::White);
        if (v.bombY >= 0) pixel(v.bombX, v.bombY, CRGB::Red);
        break;
    }
    default: break;
    }
}

void startGame(uint32_t now) {
    uint32_t seed = micros();
    switch (scheduler.current) {
    case SNAKE: game.snake = Snake{}; game.snake.reset(seed); break;
    case PONG: game.pong = Pong{}; game.pong.reset(seed); break;
    case BREAKOUT: game.breakout = Breakout{}; game.breakout.reset(seed); break;
    case LIFE: game.life = Life{}; game.life.reset(seed); break;
    case INVADERS: game.invaders = Invaders{}; game.invaders.reset(seed); break;
    default: break;
    }
    flashing = false;
    lastTick = now;
    render();
}

bool advanceGame() {
    switch (scheduler.current) {
    case SNAKE: return game.snake.step();
    case PONG: return game.pong.step();
    case BREAKOUT: return game.breakout.step();
    case LIFE: return game.life.step();
    case INVADERS: return game.invaders.step();
    default: return false;
    }
}

void setup() {
    Serial.begin(115200);
    FastLED.addLeds<WS2812B, DATA_PIN, GRB>(leds, NUM_LEDS);
    FastLED.setBrightness(scheduler.brightness);
    scheduler.resume(millis());
    startGame(scheduler.lastSwitch);
    FastLED.show();
}

void loop() {
    yield();
    uint32_t now = millis();
    bool changed = false;
    if (Serial.available()) {
        int command = Serial.read();
        if (command >= '1' && command <= '5') {
            scheduler.lock(command - '0');
            startGame(now);
            changed = true;
            Serial.println(command - '0');
        } else if (command == '0') {
            scheduler.resume(now);
            Serial.println("Auto");
        } else if (command == '+' || command == '-') {
            int previous = scheduler.brightness;
            scheduler.adjust(command == '+' ? 1 : -1);
            FastLED.setBrightness(scheduler.brightness);
            changed = previous != scheduler.brightness;
            Serial.println(scheduler.brightness);
        }
    }
    if (scheduler.update(now) || (flashing && int32_t(now - flashUntil) >= 0)) {
        startGame(now);
        changed = true;
    } else if (!flashing && now - lastTick >= periods[scheduler.current]) {
        lastTick = now;
        if (advanceGame()) {
            flashing = true;
            flashUntil = now + 120;
            FastLED.clear();
            for (int x = 0; x < WIDTH; ++x) pixel(x, HEIGHT / 2, CRGB::Red);
        } else render();
        changed = true;
    }
    if (changed) FastLED.show();
}
