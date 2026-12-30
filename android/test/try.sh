#!/bin/bash
# Runs sample prompts through the real model on a computer.
# Usage: node cases.js && bash try.sh out/warm out/cold
set -e
cd "$(dirname "$0")"
TOOLS=${ANDROID_TOOLS:-$HOME/android-tools}
command -v cygpath >/dev/null && TOOLS=$(cygpath -m "$TOOLS")
JDK=$(ls -d "$TOOLS"/jdk25/*/ | head -1)
case "$(uname -s)" in MINGW* | MSYS*) SEP=';' ;; *) SEP=':' ;; esac
LIBS=$TOOLS/libs
CP="out/cls$SEP$LIBS/jvm/litertlm-jvm-0.21.0.jar"
for j in gson-2.14.0 kotlin-stdlib-2.4.0 kotlin-reflect-2.4.0 kotlinx-coroutines-core-jvm-1.11.0; do
  CP="$CP$SEP$LIBS/android/$j.jar"
done
mkdir -p out/cls
"$JDK/bin/javac" -encoding UTF-8 -cp "$CP" -d out/cls ../src/app/dennis/Brain.java Try.java
"$JDK/bin/java" --enable-native-access=ALL-UNNAMED -Dstdout.encoding=UTF-8 -cp "$CP" Try \
  "$TOOLS/model/gemma-4-E2B-it.litertlm" "$TOOLS/model/cache" "$@"
