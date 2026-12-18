# Retro LED matrix

Five progressive 8×8 WS2812B panels form a 40×8 display. The NodeMCU starts
Snake on power-up and cycles through five autonomous games every 30 seconds.

**The factory has not compiled this sketch against the ESP8266 core. The author
will verify it on hardware.**

## Wiring and power

Disconnect power before wiring. Connect ground first.

- Power the NodeMCU from USB. Use a separate regulated 5 V supply for the
  panels. Connect its GND to every panel GND and NodeMCU GND. Keep the LED
  supply's positive rail separate from USB power.
- Connect D2 (GPIO4) through a 330 Ω resistor near the first DIN. Daisy-chain
  each DOUT to the next DIN. The default layout starts at the rightmost panel.
- Fit a 1000 µF electrolytic capacitor rated at least 6.3 V across the first
  panel's supply input, positive to 5 V and negative to GND.
- No level shifter is fitted. If the first LEDs flicker, shorten the data wire.
  If flicker persists, add a 3.3 V to 5 V logic level shifter.
- Budget up to 320 × 60 mA = 19.2 A (96 W at 5 V) for worst-case full white.
  Size the supply, wiring, connectors and branch fuses for the load. Feed
  power directly to the panels to limit voltage drop. Never route panel
  current through the NodeMCU. The brightness cap is no substitute for
  overcurrent protection. See [Adafruit's power guide](https://learn.adafruit.com/adafruit-neopixel-uberguide/powering-neopixels).

## Upload and controls

1. Install the ESP8266 core in Arduino IDE via Boards Manager. If needed, add
   `https://arduino.esp8266.com/stable/package_esp8266com_index.json` to
   Additional Boards Manager URLs in Preferences.
2. Select **NodeMCU 1.0 (ESP-12E Module)** and the USB port. Install FastLED
   via Library Manager. Open `retro-led.ino` in this folder and upload.
3. Open Serial Monitor at **115200 baud**. Send single characters.

| Key | Action |
| --- | --- |
| 1–5 | Start and lock Snake, Pong, Breakout, Game of Life or Invaders, respectively |
| 0 | Resume cycling with a fresh interval for the current game |
| + / - | Raise or lower brightness by one, within 1–40 (starts at 5/255) |

A red line marks a restart for 120 ms. The loop keeps accepting commands
during the flash. Edit `GAME_INTERVAL_MS` in `config.h` to change the interval.

## Panel tuning

Lock Pong with `2`. The cyan paddle belongs on the left, orange on the right,
and score dots appear along the top. Change one flag in `config.h` at a time
and upload again. Each panel must have progressive rows, with local LEDs
0, 8, …, 56 down the left edge.

| Symptom | Flag to toggle | Default |
| --- | --- | --- |
| Whole panels appear in reverse order | `PANEL_ORDER_REVERSED` | true |
| Score dots appear at the bottom | `FLIP_Y` | false |
| Motion reverses within each panel and jumps at seams | `FLIP_X_IN_PANEL` | false |

## Host tests

From the repository root with a C++11-capable g++ and a POSIX shell, run

```sh
firmware/retro-led/tests/run.sh
```

These tests exercise mapping, controls, scheduling and game rules. They do
not exercise the board, electrical connections or FastLED timing.

Wi-Fi, MQTT, ESPHome, DeskOS discovery and remote control are separate
follow-ups. This sketch uses no relay.
