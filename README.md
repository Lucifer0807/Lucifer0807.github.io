# Raghav Khandelwal's website

The source of [lucifer0807.github.io](https://lucifer0807.github.io/): a portfolio built like an old STD/ISD/PCO phone booth, with a phone you can pick up.

## How it works

It is a static page with no build step. GitHub Pages publishes whatever is on the `main` branch.

- `index.html`: all the text
- `css/site.css`: the look
- `js/site.js`: the call script (`HELLO` and `MENU`), the impact lamps, the prompt and grading demos (`RULES` and `GRADES`), the product demos (`IDEAS` and the launch bar), the analytics case (`CASE`), the receipt and the timer
- `js/phone.js`: the 3D phone, drawn in code
- `vendor/`: three.js 0.188.0 and Anime.js 5.1.0, bundled with esbuild to only the parts used
- `fonts/`: Anek Latin, and Anek Devanagari cut down to the letters in the button. To change the Hindi text, make a new subset.

The call is a fixed script that types itself out. It does not use an AI model, and nothing a visitor does is recorded.

To run it locally: `python3 -m http.server`, then open http://localhost:8000.

## Open source used

[three.js](https://threejs.org) (MIT), [Anime.js](https://animejs.com) (MIT) and [Anek](https://github.com/EkType/Anek) (SIL Open Font License). Their licences are next to the files.
