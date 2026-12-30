# Dennis

An Android app that helps you reply in a dating chat. Add what the other person said and it suggests three replies in your own style, shows how interested they seem and tells you the next step.

The AI runs on the phone. After a one-time model download it works without internet, and chats never leave the device.

![Dennis: chat, replies and model download](docs/cover.png)

## Features

- Type a message, paste a WhatsApp chat, or add a screenshot
- Share a chat or picture straight from WhatsApp
- Three replies to choose from: funny, warm and bold
- Interest reading, based only on what was said
- Matches the way you text, in English, Pidgin and more
- Copy or move all chats between devices

## The six steps

**D**emonstrate value, **E**ngage, **N**otice, **N**urture, **I**nvite, **S**ay it straight.

## Respect comes first

- No lies, pressure, guilt or insults
- If the other person says no, the app gives one kind goodbye and stops
- No replies if anyone seems to be under 18

These rules are checked in code (`guard` in `android/local.js`), not only by the model.

## Built with

- **Java** for the Android side and running the model
- **JavaScript, HTML and CSS** for the screens
- **Gemma 4 E2B** with **LiteRT-LM** for on-device AI

## How it works

| File | Purpose |
| --- | --- |
| `index.html` | The whole interface. Also runs as a web version backed by Claude |
| `android/local.js` | Connects the interface to the model on the phone, and holds the safety rules |
| `android/src/app/dennis/Brain.java` | Loads the model and streams answers |
| `android/src/app/dennis/MainActivity.java` | WebView, model download and sharing from other apps |

Screenshots are handled in two steps: the model reads the messages first, then writes the replies.

## Build

The app is built without Gradle. `android/build.sh` lists the tools and libraries it needs.

```bash
bash android/build.sh        # android/out/Dennis.apk
```

Requires Android 10 or newer, a 64-bit phone and about 4 GB of free space. The model (2.5 GB) is downloaded inside the app.

## Test

```bash
node test/make.js                # web version
node android/test/guard.js       # safety rules
node android/test/page.js        # Android screens, after a build
```

`android/test/try.sh` runs sample chats through the real model on a computer.

## Status

Version 1.0. The model and screens are tested on a computer. The screenshots use sample chats.

## Credits

- [Gemma](https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm) and [LiteRT-LM](https://github.com/google-ai-edge/LiteRT-LM) by Google, Apache 2.0
- [Gabarito](https://fonts.google.com/specimen/Gabarito) and [Figtree](https://fonts.google.com/specimen/Figtree) fonts, SIL Open Font License

## License

MIT
