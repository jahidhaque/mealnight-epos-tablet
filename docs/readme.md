### launch app as kiosk 

```
under `app-launcher` use those `.kt` files to launch app as kiosk.
```

File location would be 
```
android/app/src/main/java/com/mealnight/tabletepos/ApkInstaller.kt
android/app/src/main/java/com/mealnight/tabletepos/KioskLauncher.kt
android/app/src/main/java/com/mealnight/tabletepos/UpdateWorker.kt

```


the `fle_paths.xml` would be in 

```
android/app/src/main/res/xml/file_paths.xml
```

# manifest json

A manifest json file would be in `https://mealnight.com/public/tablet/manifest.json`

which looks like this - 
```
{
  "latestVersionCode": 7,
  "apkUrl": "https://mealnight-assets.s3.eu-west-1.amazonaws.com/tablet/meal-night-epos-tablet.apk",
  "sha256": "d6b3e9f4a9f6b0d3f69be5c6a0e2faaa0d9f1f0a6e1c330a7db2945e4f8b6621"
}


```

to create new `sha256` use `shasum -a 256 meal-night-epos-tablet.apk`

### AndroidManifest.xml file. 

Replace current `android:targetSdkVersion` in `android/app/src/main/AndroidManifest.xml` with the one from `app-launcher/AndroidManifest.xml`


### `BootReceiver.kt` file - 
copy the `BootReceiver.kt` file from `app-launcher` to `android/app/src/main/java/com/mealnight/tabletepos`


`
a25c899102c438c806c50368158e816282015e5d51779b0eca00c7b34c42ac52
`
