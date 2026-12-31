# The Android app's listing, for F-Droid

F-Droid reads the app's listing from `metadata/android/<locale>/`, in fastlane's layout. It is the Google Play
listing as published: the title, short and full descriptions and the feature graphic in Play's ten languages, and
the en-US phone screenshots and icon (`public/icon-512.png`), which F-Droid shows in the other languages too.
Change it with the Play listing.

`metadata/android/<locale>/changelogs/<versionCode>.txt` says what is new in a version, at most 500 characters: the
same text as in Google Play. It has to be on the commit the release is tagged from, as F-Droid reads it there. From
1.5.20 (33).
