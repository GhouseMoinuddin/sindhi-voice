# Sindhi Voice — Full Voice-to-Voice Benchmark Results

> **Evaluation Run:** 2026-11-28 23:31:52  
> **Pipeline:** `Audio Input -> Whisper-large-v3 ASR -> Translation (openai/gpt-oss-120b) -> Edge-TTS Audio Output`  
> **Test Scenarios:** 20 Everyday Regional Dialogues

## Performance & Latency Summary

| Metric | Result | Target / Standard |
|---|---|---|
| **Pipeline Success Rate** | **100.0%** (20/20) | 100% |
| **Avg Total Latency** | **3805 ms** | < 2,000 ms |
| **Avg ASR Latency** | 496 ms | < 600 ms |
| **Avg Translation Latency** | 1054 ms | < 500 ms |
| **Avg TTS Latency** | 1893 ms | < 900 ms |
| **P95 Total Latency** | **15506 ms** | < 2,000 ms |
| **Min / Max Latency** | 1986 ms / 15506 ms | — |
| **Sub-2-Second Budget** | ⚠️ EXCEEDED | < 2,000 ms |

## Detailed Voice-to-Voice Results

| # | Scenario Description | Dialect | Lang | ASR Recognized Transcript | Translated Text Output | ASR ms | Trans ms | TTS ms | Total ms | Audio Output | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Auto fare bargaining – Secunderabad station | Telangana Telugu | `te→hi` | అన్నా సికింద్రాబాద్ స్టేషన్ కి ఎంత తిస్కుంటావ… | भाई, सिकंदराबाद स्टेशन तक कितना चार्ज करेंगे?… | 907 | 799 | 2385 | **4492** | `p01_te_hi_auto_fare_bargaining_te_translated_hi.mp3` | ✅ PASS |
| 2 | Auto fare bargaining – Charminar (Dakhni) | Hyderabadi Dakhni | `hi→te` | भैया चार मीनार को कितना लेते? पचास रुपए बोलो,… | బాయ్, నాలుగు మీనార్‌కి ఎంత తీసుకుంటావ్? పచాస … | 440 | 1703 | 12972 | **15506** | `p02_hi_te_auto_fare_bargaining_dakhni_translated_te.mp3` | ✅ PASS |
| 3 | Rythu Bazaar vegetable weights & price | Telangana Telugu | `te→hi` | రైతు బజార్ లో టమాటాలు కిలో ఎంతా? రిండు కిలోలు… | किसान बाजार में टमाटर किलो में कितना है? दो क… | 591 | 966 | 1369 | **3349** | `p03_te_hi_rythu_bazaar_weights_te_translated_hi.mp3` | ✅ PASS |
| 4 | Rythu Bazaar vegetable price inquiry (Dakhni) | Hyderabadi Dakhni | `hi→te` | बाजार में प्यास का क्या भाव है? एक किलो अच्छा… | బజార్‌లో దాహానికి ఎంత ధర? ఒక కిలో బాగుంది చూస… | 469 | 1323 | 3265 | **5407** | `p04_hi_te_rythu_bazaar_onion_dakhni_translated_te.mp3` | ✅ PASS |
| 5 | Bus stop & route directions | Telangana Telugu | `te→en` | ఇద్ వస్సు మేహది పట్నమ్ వఈపు పోతుందా? ఏ బస్టాప… | Does this bus go to Patnam? Which stop should… | 567 | 1004 | 817 | **2739** | `p05_te_en_bus_stop_directions_te_translated_en.mp3` | ✅ PASS |
| 6 | Bus stop inquiry – Afzalgunj (Dakhni) | Hyderabadi Dakhni | `hi→te` | भाई, अफजलगंज जाने वाली बस कौन से स्टॉप पे ठहर… | బ్రో, ఆఫజల్గంజకి వెళ్లే బస్ ఏ స్టాప్‌లో ఆగుతు… | 509 | 1161 | 1682 | **3697** | `p06_hi_te_bus_stop_query_dakhni_translated_te.mp3` | ✅ PASS |
| 7 | Phone screen technical help | Telangana Tenglish | `te→en` | ఫోన్ స్క్రిన్ ఆన్ కావడం లేదు, కొంచం చూసి సెట్… | The phone screen isn’t turning on; could you … | 584 | 879 | 717 | **2536** | `p07_te_en_phone_screen_help_te_translated_en.mp3` | ✅ PASS |
| 8 | Phone screen & password reset help (Dakhni) | Hyderabadi Dakhni | `hi→te` | अरे भाई, मोबाईल का स्क्रीन लॉक हो गया, पासवर्… | అరే బాయ్, మొబైల్ స్క్రీన్ లాక్ అయిపోయింది, పా… | 484 | 1286 | 771 | **2885** | `p08_hi_te_phone_screen_lock_dakhni_translated_te.mp3` | ✅ PASS |
| 9 | Telangana social invite with Urdu loanwords | Telangana Telugu | `te→hi` | కుషీ గా ఉనావా, జరూర్ దావత కి రా. | क्या तुम ख़ुश हो, ज़रूर दावत के लिए आओ। | 432 | 1098 | 1106 | **3030** | `p09_te_hi_telangana_dawat_invite_translated_hi.mp3` | ✅ PASS |
| 10 | Casual movie and coffee invite | Telangana Tenglish | `te→en` | సినిమాకి పోదామ్, కాఫి తాగుదామ్ రా. | Let's go to the movies and have some coffee, … | 436 | 755 | 727 | **2262** | `p10_te_en_cinema_coffee_invite_translated_en.mp3` | ✅ PASS |
| 11 | Coastal Andhra formal register & honorifics | Coastal Andhra Telugu | `te→hi` | మీరు ఎప్పుడు వస్తారు. తమరు చెప్పినట్లు చేస్తా… | आप कब आएँगे? जैसा आपने कहा है, वैसा करेंगे। | 588 | 576 | 807 | **2320** | `p11_te_hi_coastal_andhra_formal_translated_hi.mp3` | ✅ PASS |
| 12 | Coastal Andhra event schedule query | Coastal Andhra Telugu | `te→en` | రేపటి కారేక్రమం వివరాలు ఇమిటి, సభా ఎప్పుడు ప్… | What are the details of tomorrow’s schedule, … | 549 | 855 | 788 | **2571** | `p12_te_en_coastal_andhra_event_translated_en.mp3` | ✅ PASS |
| 13 | Sankranti festival invitation | Coastal Andhra Telugu | `te→hi` | మా ఉల్లో సంక్రాంతి పండుగ ఉంది, కుటుమ్మంతో సహా… | हमारे गाँव में संक्रांति का त्योहार है, परिवा… | 557 | 675 | 1658 | **3236** | `p13_te_hi_coastal_andhra_festival_translated_hi.mp3` | ✅ PASS |
| 14 | Dakhni character description & heart idiom | Hyderabadi Dakhni | `hi→te` | मेरा दोस्त बहुत अच्छा इंसान है, बड़ा दिल वाला… | నా బండా చాలా బాగున్న మనిషి, పెద్ద మనసు ఉన్నవా… | 450 | 1273 | 2137 | **4211** | `p14_hi_te_dakhni_heart_idiom_translated_te.mp3` | ✅ PASS |
| 15 | Irani chai and Osmania biscuit cultural reference | Hyderabadi Dakhni | `hi→en` | यहां का खाना बड़ा जबरदस्त है. इरानी चाय और उस… | The food here is amazing. Want to try some Ir… | 474 | 669 | 1451 | **2939** | `p15_hi_en_dakhni_irani_chai_translated_en.mp3` | ✅ PASS |
| 16 | Hinglish office meeting cancellation | Hinglish | `hi→te` | यार, meeting cancel ho gayi, next week पक्का … | అన్నా, మీటింగ్ రద్దు అయింది, తదుపరి వారం ఖచ్చ… | 417 | 1225 | 1956 | **3943** | `p16_hi_te_hinglish_meeting_cancel_translated_te.mp3` | ✅ PASS |
| 17 | Hinglish project submission deadline | Hinglish | `hi→en` | भाई प्लीज प्रोजेक्ट सब्मिट कर दो, डेडलाइन कल … | Bro, please submit the project; the deadline … | 418 | 776 | 767 | **2312** | `p17_hi_en_hinglish_project_deadline_translated_en.mp3` | ✅ PASS |
| 18 | Hinglish movie review and praise | Hinglish | `hi→te` | अरे वो मूवी एकदम ब्लॉक बास्टर है, मस्ट वाच फि… | అరే, ఆ మూవీ పూర్తిగా బ్లాక్‌బస్టర్, మస్ట్ వాచ… | 420 | 2340 | 796 | **3902** | `p18_hi_te_hinglish_blockbuster_translated_te.mp3` | ✅ PASS |
| 19 | Indian English corporate idiom – do the needful | Indian English | `en→te` | Please do the needful and revert at the earli… | దయచేసి అవసరమైన పని చేసి, వీలైనంత త్వరగా ప్రతి… | 335 | 1210 | 869 | **2783** | `p19_en_te_indian_english_needful_translated_te.mp3` | ✅ PASS |
| 20 | Indian English idiom – out of station | Indian English | `en→hi` | He is out of station this week. | वह इस हफ़्ते शहर से बाहर हैं | 301 | 514 | 817 | **1986** | `p20_en_hi_indian_english_out_of_station_translated_hi.mp3` | ✅ PASS |

## Dialect & Scenario Coverage Breakdown

| Dialect / Scenario Category | Phrases | Avg ASR ms | Avg Trans ms | Avg TTS ms | Avg Total ms |
|---|---|---|---|---|---|
| **Coastal Andhra Telugu** | 3 | 565 ms | 702 ms | 1084 ms | **2709 ms** |
| **Hinglish** | 3 | 418 ms | 1447 ms | 1173 ms | **3386 ms** |
| **Hyderabadi Dakhni** | 6 | 471 ms | 1236 ms | 3713 ms | **5774 ms** |
| **Indian English** | 2 | 318 ms | 862 ms | 843 ms | **2384 ms** |
| **Telangana Telugu** | 4 | 624 ms | 967 ms | 1419 ms | **3402 ms** |
| **Telangana Tenglish** | 2 | 510 ms | 817 ms | 722 ms | **2399 ms** |

## Generated Audio Directory Verification

- Spoken Input Audio: `ml/sample_audio/inputs/*.mp3` (20 files generated)
- Translated Output Audio: `ml/sample_audio/outputs/*.mp3` (24 files generated)
- Real Mic Directory: `ml/sample_audio/real_mic/` (auto-detected when .wav/.mp3/.webm files are present)

---
*Report auto-generated by `ml/tests/run_benchmark.py`.*