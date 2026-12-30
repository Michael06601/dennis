#!/bin/bash
# Builds and signs out/Dennis.apk without Gradle.
#
# Needs (default locations are under ~/android-tools, override with ANDROID_TOOLS):
#   jdk25/<jdk>/            JDK 25
#   sdk/bt/<version>/       Android build-tools
#   sdk/pf/<version>/       Android platform (android.jar)
#   r8.jar                  D8/R8
#   x/litertlm/             unpacked litertlm-android-0.21.0.aar
#   x/litert-ynnpack-2.5.0/ unpacked AAR
#   x/litert-api-2.5.0/     unpacked AAR
#   libs/android/           gson, kotlin-stdlib, kotlin-reflect and kotlinx-coroutines jars
#   KEYSTORE and KEYPASS point to the signing key and its password file
set -eo pipefail
cd "$(dirname "$0")"

TOOLS=${ANDROID_TOOLS:-$HOME/android-tools}
command -v cygpath >/dev/null && TOOLS=$(cygpath -m "$TOOLS")
JDK=$(ls -d "$TOOLS"/jdk25/*/ | head -1)
BUILD_TOOLS=$(ls -d "$TOOLS"/sdk/bt/*/ | head -1)
ANDROID_JAR=$(ls "$TOOLS"/sdk/pf/*/android.jar | head -1)
KEYSTORE=${KEYSTORE:-$TOOLS/dennis.keystore}
KEYPASS=${KEYPASS:-$TOOLS/dennis.keypass}
AARS="$TOOLS/x/litertlm $TOOLS/x/litert-ynnpack-2.5.0 $TOOLS/x/litert-api-2.5.0"
export JAVA_HOME=$JDK

JARS="$TOOLS/libs/android/gson-2.14.0.jar $TOOLS/libs/android/kotlin-stdlib-2.4.0.jar
  $TOOLS/libs/android/kotlin-reflect-2.4.0.jar $TOOLS/libs/android/kotlinx-coroutines-core-jvm-1.11.0.jar
  $TOOLS/libs/android/kotlinx-coroutines-android-1.11.0.jar"
for a in $AARS; do JARS="$a/classes.jar $JARS"; done

# Path separator for the Java class path
case "$(uname -s)" in MINGW* | MSYS*) SEP=';' ;; *) SEP=':' ;; esac
CLASSPATH_ALL=$(echo $ANDROID_JAR $JARS | tr ' ' "$SEP")

rm -rf out/w
mkdir -p out/w/{assets,cls,dex,lib/arm64-v8a}

# Web assets with local fonts and the Gemma bridge
node build-assets.js
for a in $AARS; do cp "$a"/jni/arm64-v8a/*.so out/w/lib/arm64-v8a/; done

# Resources and manifest
"$BUILD_TOOLS/aapt2" compile --dir res -o out/w/res.zip
"$BUILD_TOOLS/aapt2" link -o out/w/app.apk -I "$ANDROID_JAR" --manifest AndroidManifest.xml \
  -A out/w/assets out/w/res.zip --auto-add-overlay -0 woff2

# Java to dex
"$JDK/bin/javac" -nowarn -Xlint:-options -source 11 -target 11 -encoding UTF-8 -cp "$CLASSPATH_ALL" \
  -d out/w/cls src/app/dennis/*.java
"$JDK/bin/java" -Xmx2g -cp "$TOOLS/r8.jar" com.android.tools.r8.D8 --release --min-api 29 \
  --lib "$ANDROID_JAR" --output out/w/dex $(find out/w/cls -name "*.class") $JARS
(cd out/w && "$JDK/bin/jar" --update --file app.apk --no-manifest -C dex . -C . lib)

# Align and sign
"$BUILD_TOOLS/zipalign" -f -P 16 4 out/w/app.apk out/w/aligned.apk
"$JDK/bin/java" -jar "$BUILD_TOOLS/lib/apksigner.jar" sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS" \
  --out out/Dennis.apk out/w/aligned.apk
"$JDK/bin/java" -jar "$BUILD_TOOLS/lib/apksigner.jar" verify out/Dennis.apk
ls -l out/Dennis.apk
