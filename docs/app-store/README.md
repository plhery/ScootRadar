# ScootRadar on the App Store

Everything App Store Connect asks for the iOS app, ready to paste or to push
with the API. The listing text for each language is in `metadata/<locale>/`
(one file per field, in the layout `fastlane deliver` reads), the screenshots
in `screenshots/<locale>/`.

## The app record

| Field | Value |
| --- | --- |
| Name | per language, `metadata/<locale>/name.txt` (English: ScootRadar: E-Scooter Map) |
| Bundle ID | `com.plhery.scootradar` (team `HGC93X794T`) |
| SKU | `scootradar-ios` |
| Primary language | English (U.S.) |
| Primary category | Navigation |
| Secondary category | Travel |
| Price | Free, no in-app purchases |
| Support URL | https://scootradar.com/privacy#contact |
| Marketing URL | https://scootradar.com |
| Privacy policy URL | https://scootradar.com/privacy |
| Accessibility URL | https://scootradar.com/accessibility (see Accessibility) |
| Copyright | 2026 Paul-Louis Hery |
| Version | 1.5.20 |
| Devices | iPhone and iPad (`TARGETED_DEVICE_FAMILY = "1,2"`), iOS 26 or newer. iPhones keep the app upright; iPads turn it every way |
| Export compliance | `ITSAppUsesNonExemptEncryption = NO` in the build: the app only uses HTTPS through Apple's APIs |
| Sign-in for review | none: the app has no accounts |
| Content rights | The app shows third-party content: the operators' public vehicle feeds (GBFS), public authorities' open data and, where an operator publishes no feed, the vehicle map of its own rider app, credited in Settings › About |

## Age rating

Every question of the current questionnaire is answered **None** or **No**:

- In-app controls: parental controls No, age assurance No.
- Capabilities: unrestricted web access **No** (the app has no browser; its few
  links open fixed pages in Safari), user-generated content No (passes stay on
  the iPhone), social media No, messaging and chat No, advertising No
  (operators' names and prices are not paid placements).
- Mature themes, medical or wellness, sexuality or nudity, violence,
  chance-based activities: None.

The result is **4+**.

## App Privacy

Data is collected; none of it is linked to the user or used for tracking. The
code and the backends say why each type is there:

| Data type | Purposes | Linked | Tracking | Where it comes from |
| --- | --- | --- | --- | --- |
| Location › Precise Location | App Functionality | No | No | The scooter API receives the bounds of the map on screen; when the map follows the rider their midpoint is the rider's position. They are kept only in a Sentry error report when the server fails (90 days). |
| Location › Coarse Location | Analytics, App Functionality | No | No | Umami derives an approximate place from the IP address (the IP itself is not stored); the address search sends the map centre rounded to about a kilometre to Geoapify. |
| Search History | App Functionality | No | No | Address text goes through the server to Geoapify (and Photon as a fallback), which keep it up to 24 hours. |
| Usage Data › Product Interaction | Analytics | No | No | Screen views and named actions to the self-hosted Umami (`docs/analytics.md`); on by default, off under Settings › About › Privacy. |
| Diagnostics › Other Diagnostic Data | Analytics, App Functionality | No | No | Generic failure events in Umami, and the server's own error reports in Sentry. |
| Identifiers › Device ID | Analytics | No | No | From 1.5.8, a random install ID sent with each Umami event, so that a rider who comes back is counted once (Desk [574]): made on the phone, kept out of backups, replaced after 13 months and deleted when Settings › About › Privacy is turned off. It is joined to no account, name or advertising ID (Desk [593], 6 December 2026). |

Not collected: contact info, health, financial info, contacts, user content,
browsing history, the advertising identifier (no IDFA), purchases, sensitive
info. `ios/ScootRadar/PrivacyInfo.xcprivacy` declares the same, with
no tracking domains, and the required-reason APIs the app calls: UserDefaults
(`CA92.1`) and the system uptime (`35F9.1`, for time between events). The app
links no third-party SDK.

## Accessibility

The App Store's accessibility labels are declared through the API, the same on
iPhone and iPad. The Accessibility URL's page (`src/app/(map)/accessibility/page.tsx`)
lists under "Works today" exactly the features declared: change the two together.
The description's ALSO list names only declared features too.

| Feature | Declared | Why |
| --- | --- | --- |
| Dark Interface | Yes | Settings › Appearance › Dark, and System in Dark Mode |
| Reduced Motion | Yes, since 4 November 2026 | Tested in 1.3.0 on the iPhone and iPad simulators: with Reduce Motion on, the map moves without animating |
| Larger Text | Yes, since 13 November 2026 | Checked in 1.4.0 at AX3 and AX5 on the iPhone and iPad simulators: see below |
| VoiceOver, Voice Control | No | Not tested on a device yet |
| Differentiate Without Color Alone, Sufficient Contrast | No, and staying No | Some providers' dots differ only by colour, the light map's dots are below the contrast Apple asks, and so is the dark map's no-riding edge (2.8:1 on Quiet's dark land). On 6 November 2026 the map's look was kept as it is, so both stay undeclared and the accessibility page lists them under "Known gaps", with what a rider can do meanwhile. From the build after 1.3.0, what is written on a provider's colour (the selected pill, the initials, the parking "P") reads at 4.5:1 or better (`ScooterMapLook.ink(on:)`), and Settings' grey text is darker: 5.4:1 on the fully open sheet, about 4.3:1 where the half-open glass sheet lets the light map through |
| Captions, Audio Descriptions | No | The app has no video or audio |

**Larger Text is declared since 1.4.0.** In 1.3.0, at twice the standard
text size (AX3), the zone legend over a tall card went up under the search bar
and pushed the card past the foot of the screen; the fix of 4 November 2026
keeps the legend between the two, scrolling. Once 1.4.0 was live, its build
was checked on 13 November 2026 at AX3 and AX5 on the iPhone 17 Pro Max and
iPad simulators (map, legend, a scooter's card to its end, the walk, Filters,
search and Settings), Larger Text was declared on iPhone and iPad, and the
page's Larger Text line moved to "Works today" in the same change. The text drawn on the map follows the text size too since the same
build: the scooters' names and walking times grow up to twice their size (AX3
and above stay at 24 pt, their pills 52 pt tall), and the clusters' counts grow
as far as their discs allow, which keep their size so the map is laid out as
before (`ScooterMapLook.textScale(for:)`). A larger name shows whole or not at
all: on an iPhone at AX3 the controls cover most of the map, so few names show
there, and the card names the nearest scooter at full size.

## Screenshots

Portrait, PNG without alpha, one set for each listing language:

- `screenshots/<locale>/6.9/`: 1320×2868 (iPhone 17 Pro Max), for the large
  iPhones (`APP_IPHONE_67` in the API);
- `screenshots/<locale>/6.3/`: the same frames scaled to 1206×2622 (iPhone 17
  Pro), the size App Store Connect requires (`APP_IPHONE_61`);
- `screenshots/<locale>/13/`: 2064×2752 (iPad Pro 13-inch), which App Store
  Connect requires since the app runs on iPad (`APP_IPAD_PRO_3GEN_129`): the
  same frames, made on 23 October 2026, on a drawn iPad with the panel
  beside the map, the headlines saying "iPad" where the iPhone's say "iPhone".
  There are six: the battery frame showed the levels that 1.5.0's range slider
  replaced, so it left the iPad sets with 1.5.0 until the iPad's is taken again
  with a minimum range.

Each frame, made on 20 October 2026, sets a headline on blue above a drawn
iPhone showing the app with live data, and lifts the part of the screen the
headline is about forward at full size. The headlines are in
`screenshots/captions.json`, written for each language rather than
translated. Every language opens on the providers and shows the pier second:

- every provider around Zürich main station (location 47.3763,8.5395), with
  the providers' row lifted;
- the pier in 3D, from `-ScreenshotCamera "34.00980,-118.49600,700,50,230"`
  with the location at 34.01016,-118.49496 and the flat terrain users get;
- the price on a Voi scooter's card;
- the route to a scooter 3 to 5 minutes' walk away;
- the range filter at 5 km+ (3 mi+ in English, which the app shows in miles),
  taken again from 1.5.0 on 13 November 2026 when the range slider replaced the
  battery levels (issue #12's third take): the Filters sheet lifted down to the
  end of the slider's help text, which makes the panel taller than the others,
  so it grows downward and the sheet's title stays in view (set the range back
  to Any afterwards: the app keeps it);
- the same street at night;
- Europe at night, with each city's count.

To take them again, launch the app in each language with a region whose units
and words fit (`-AppleLanguages "(de)" -AppleLocale de_CH`): `en_US` (feet),
`en_GB` (yards), `de_CH`, `fr_CH`, `it_CH`, `es_ES`, `es_MX` (where the app
says "scooter"), `nl_NL`, `nb_NO` and `pt_PT`. Set the simulator's location
(`xcrun simctl location <device> set 47.3763,8.5395`) and the status bar
(`xcrun simctl status_bar <device> override --time 9:41 …`), and save each
capture without alpha (`ffmpeg -i shot.png -pix_fmt rgb24 out.png`).

A Debug build opens on a chosen view, such as a landmark in 3D, with
`xcrun simctl launch <device> com.plhery.scootradar -ScreenshotCamera
"37.79554,-122.39400,650,62,55"`: the point looked at, the camera's distance
from it in metres, the pitch and the heading. `-ScreenshotTerrain realistic`
draws the ground in 3D, which the app itself does not, so the store frames
leave it out. With location allowed, the simulator's location then gives the
walking times and the map stays where the camera put it. Release builds
leave both arguments out.

`-ReviewPromptDue YES` makes a Debug build ask for a rating at every calm moment
on the map, its first fresh feed's too, so that the simulator shows Apple's rating
prompt over the map (development builds always show it; TestFlight never does).
Release builds leave it out.

## Review notes

Paste into App Review Information › Notes:

```
ScootRadar shows the live positions of shared e-scooters and bikes from many
operators on one map. It has no accounts, no purchases and no ads, so no demo
account is needed.

To try it:
1. On launch the map shows the covered city nearest the device's time zone,
   with city totals. Tap "Near me" and allow location access to see the
   scooters around you. Where no operator publishes data (Cupertino, for
   instance), the bottom card says so and lists the closest covered cities,
   such as San Jose; tap one to go there.
2. Or tap the search bar and type a city, e.g. "Zürich" or "Lyon". Zoom in to
   street level to see one dot per scooter.
3. Tap a scooter: the card shows the walking time, battery or range, and a
   price estimate. "Directions" draws the walking route with Apple Maps'
   directions. Where the operator's feed gives a rental link (Voi in Zürich,
   for instance), "Open in <operator>" opens that operator's own app (or its
   website if the app isn't installed), where riders unlock and pay; ScootRadar
   itself rents nothing.
4. Filters (range, operators) and Settings (appearance, map style, language,
   ride passes, privacy switch for usage statistics) open from the
   search bar.
5. Links to the map on scootradar.com open in the app, e.g.
   https://scootradar.com/map?origin=47.3769,8.5417 opens it on Zürich.

The positions come from the operators' public GBFS feeds and public
authorities' open data (for example opentransportdata.swiss and
transport.data.gouv.fr) and, where an operator publishes none, from the
vehicle map its own rider app shows; Settings › About lists the sources.
ScootRadar is independent of the operators and says so in its description.
Location is used only while the app is open, to centre the map and compute
walking times; the app works fully without it (search a place).
```

Contact for review: the account holder's name, phone and email, entered by the
user in App Store Connect.

## Availability

The storefronts are the account holder's choice, set with the `availability`
command below or on the web (Pricing and Availability).

Since 28 December 2026 the app is offered in 163 of Apple's 175 storefronts.
That is every storefront except China, where an app needs an ICP filing, and
the 11 where shared e-scooters are known to run but the map shows about half
of them or fewer, so a local rider would find it thin or empty there. Countries
with no known shared e-scooters are in, since there is nothing there for the
map to miss; the map shows e-scooters, so shared bikes or mopeds alone don't
keep a country out. "New territories" stays off, so Apple adds no storefront
on its own.

Left out, as of 28 December 2026, with the operators the map misses:
- **Europe:** Russia (Whoosh, Urent, Yandex).
- **Middle East and Africa:** Saudi Arabia (SAHAM only, of several), Qatar
  (Lime only, of several), Jordan (E-Ride) and Egypt (Rabbit).
- **Asia:** China (the ICP filing), the Philippines (Moovr), Uzbekistan,
  Kyrgyzstan, Mongolia and Armenia (JET, Yandex, Whoosh, Urent and local
  operators).
- **The Americas:** Colombia (Yango).

Added on 24 October 2026, once the app maps put them at "Almost": the United
Kingdom, Italy, Sweden, Finland, Austria and Hungary, Japan, Brazil and Chile.

Added on 26 October 2026, once version 1.1.0 knew their operators: South
Korea, Turkey, Poland, Kazakhstan, Azerbaijan, Georgia and Belarus.

Added on 26 October 2026, once version 1.2.0 (build 960) knew the towns of
Bolt's and Lime's rider maps: Estonia, Lithuania, Latvia, Slovakia, Bulgaria,
Slovenia, Romania, Portugal, Cyprus, Ukraine, Greece, Denmark, the United
Arab Emirates and Mexico.

Added on 4 November 2026, as their shared e-scooters are all or mostly on
the map, or they have none: Czechia, Croatia, Ireland, the Netherlands and
Luxembourg, Kuwait, Oman, South Africa and Rwanda, Malaysia, Indonesia,
Singapore, Thailand, Vietnam, India, Hong Kong and Taiwan, Costa Rica, Peru
and Argentina. Later that day, once Hopp's feeds for them were on the map:
Bahrain and the Dominican Republic.

Added on 28 December 2026, once Neuron's nine towns were on the map: Australia.

A country joins once the map covers it, by adding its code to the list:

```
--territories AFG,AGO,AIA,ALB,ARE,ARG,ATG,AUS,AUT,AZE,BEL,BEN,BFA,BGR,BHR,BHS,BIH,BLR,BLZ,BMU,BOL,BRA,BRB,BRN,BTN,BWA,CAN,CHE,CHL,CIV,CMR,COD,COG,CPV,CRI,CYM,CYP,CZE,DEU,DMA,DNK,DOM,DZA,ECU,ESP,EST,FIN,FJI,FRA,FSM,GAB,GBR,GEO,GHA,GMB,GNB,GRC,GRD,GTM,GUY,HKG,HND,HRV,HUN,IDN,IND,IRL,IRQ,ISL,ISR,ITA,JAM,JPN,KAZ,KEN,KHM,KNA,KOR,KWT,LAO,LBN,LBR,LBY,LCA,LKA,LTU,LUX,LVA,MAC,MAR,MDA,MDG,MDV,MEX,MKD,MLI,MLT,MMR,MNE,MOZ,MRT,MSR,MUS,MWI,MYS,NAM,NER,NGA,NIC,NLD,NOR,NPL,NRU,NZL,OMN,PAK,PAN,PER,PLW,PNG,POL,PRT,PRY,ROU,RWA,SEN,SGP,SLB,SLE,SLV,SRB,STP,SUR,SVK,SVN,SWE,SWZ,SYC,TCA,TCD,THA,TJK,TKM,TON,TTO,TUN,TUR,TWN,TZA,UGA,UKR,URY,USA,VCT,VEN,VGB,VNM,VUT,XKS,YEM,ZAF,ZMB,ZWE
```

Apple has no storefront for Bonaire (Caribbean Netherlands), so it cannot be
ticked. Whatever the storefronts, the map covers every country in the
catalogue: a rider from an included country sees scooters abroad too, and so
does anyone in Bonaire who has the app from another store.

## Build and upload

First add the providers put on the map since the last release
(`git log -p -- data/providers.json`) at the end of `providersSince5December2026`
in ios/ScootRadar/ViewModels/ScooterMapModel.swift, one group a day, in order.
The app reads a choice of one provider's bikes kept by 1.5.20 or earlier by it,
and a day left out makes it take the newer providers for chosen ones. No longer
needed once hardly anyone updates from those versions.

```sh
ASC_KEY_ID=<key id> ASC_ISSUER_ID=<issuer id> scripts/upload-ios-app.sh
```

It archives a Release build with automatic signing through the API key
(`~/.appstoreconnect/private_keys/AuthKey_<key id>.p8`), numbers it with the
commit count of HEAD and uploads it with `ios/ExportOptions.plist`. Without the
two variables it signs and uploads with the Apple account signed in to Xcode.
The app's record must exist in App Store Connect first, or the upload fails
with "App record not found". The build then appears in TestFlight once Apple
has processed it. It never submits for review.

Signing was checked on 16 October 2026 with the Xcode account: the archive and
an App Store export (build 391) came out signed for team `HGC93X794T` with a
cloud-managed Apple Distribution certificate, an App Store profile valid for a
year and the `applinks:scootradar.com` entitlement.

## Push the listing

```sh
export ASC_KEY_ID=<key id> ASC_ISSUER_ID=<issuer id>
node scripts/app-store-connect.mjs check
node scripts/app-store-connect.mjs listing --apply
node scripts/app-store-connect.mjs screenshots --apply --replace
node scripts/app-store-connect.mjs availability --territories <the list under Availability> --apply
node scripts/app-store-connect.mjs testflight --apply
```

Without `--apply` each command only prints what it would send; `check` also
measures every field against App Store Connect's limits. `listing` sends the
categories, the texts of each language, the URLs, the copyright, the age
rating answers and the review notes above, and attaches the newest processed
build of the version when none is. `screenshots --replace` deletes each set's
screenshots before uploading the folder's, so the listing shows only those.
The app record itself, the App
Privacy answers, the EU trader status and the review contact are entered on
the web. Nothing here submits the version for review.

## Search words

App Store search reads the name, the subtitle and `keywords.txt`, not the
description or the promotional text. The name, subtitle and keywords change
only with a new version. Words combine only within one language: "trottinette
zurich" finds the app because the French name and keywords hold both words.
Each storefront searches several of the listing's languages
([Apple's table](https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations/)):
Switzerland German, English (U.K.), French and Italian; Belgium English (U.K.),
Dutch and French; Norway English (U.K.) and Norwegian; the United States
English (U.S.), French and Spanish (Mexico); most other European storefronts
their own language and English (U.K.), and Sweden, Finland and Poland only
English (U.K.). So:

- a word goes in one of a storefront's languages, unless a phrase needs it in
  another (Zürich is in the German and the French keywords, for "e-scooter
  zürich" and "trottinette zurich");
- the keywords hold the singular when the name has the plural: a search for
  "monopattino" doesn't find a name with "monopattini";
- a city goes in only where the map shows scooters, never one it doesn't
  cover (Paris, Geneva, Madrid), nor one in a country the app isn't offered in
  (Medellín: no Colombian storefront), and an operator's name never does (App
  Review Guidelines 2.3.7).

## Universal links

`public/.well-known/apple-app-site-association` gives
`HGC93X794T.com.plhery.scootradar` the map's links: `/map` with or without its
query, and the old links to the map at `/` that carry `origin`. The app claims
`applinks:scootradar.com`, and since 1.5.17
`applinks:www.scootradar.com` (`ios/ScootRadar/ScootRadar.entitlements`): www
serves the file itself, without a redirect. The App ID's capability names no
domain (its profiles allow any), so another one needs no change in Apple's
console. The app reads
the link in `ScooterMapLink`: a city's centre opens like the city chosen in the
search, any other point moves the map there, `minRange` sets the range
filter, in metres, and `zones`, `vehicles` and `parking` the zones, the
Filters' Vehicles and Parking spots, as on the web map, for that visit; the
`minBattery` of links from before it is ignored.
`src/lib/appSiteAssociation.test.ts` keeps the file, the entitlement
and the Xcode project in step.

Test in the simulator:

```sh
xcrun simctl openurl booted "https://scootradar.com/map?origin=47.3769,8.5417"
```

## Links from the website

Every link from scootradar.com to the App Store is a campaign link, built by
`appStoreUrl()` in `src/lib/appStore.ts`: the provider token `pt=129628155`
(the vars `APP_STORE_ID` and `APP_STORE_PROVIDER_TOKEN` in `wrangler.jsonc`)
and a campaign `ct` for where it sits, which App Analytics counts under
Sources › Campaigns.

- `web-hero` and `web-closing`: the landing page's two **Get the iPhone app**
  buttons.
- `web-qr`: the QR code beside the first one on a computer, drawn when the site
  is built (`npm run generate:app-store-qr`; `src/lib/appStore.test.ts` reads
  it back).
- `web-map-settings` and `web-map-location`: the map on an iPhone, in
  Settings › About and at the end of the help to turn location back on.
- `web-banner`: Safari's Smart App Banner, the `apple-itunes-app` tag of every
  page. Its `app-argument` is the page's address; the Worker writes in the one
  each page was opened with, and the service worker does the same for the map
  it keeps, so the banner's **Open** lands on the link's place
  (`ScooterMapLink`).
