# Webový dopyt bez WordPressu

Všetky jazykové verzie používajú rovnaký endpoint. Úspech vyžaduje, aby CRM vrátilo ID a Resend prijal internú notifikáciu. Samotné prijatie zo strany Resend nepotvrdzuje doručenie do schránky. E-mail obsahuje všetky údaje aj pri opakovanej správe od kontaktu, ktorý CRM už pozná. Existujúca deduplikácia CRM podľa kontaktu ostáva; nová správa od toho istého kontaktu nemusí založiť ďalšiu kartu. Pri čiastočnom výpadku ostáva doručená vetva zachovaná, zákazník vidí stav bez potvrdenia a môže zopakovať nezmenený dopyt. Resend deduplikuje rovnaké ID v rámci svojho 24-hodinového okna. Žiadne údaje zákazníka ani odpovede poskytovateľov sa nezapisujú do Vercel logu.

## Pred produkciou

1. V projekte livein-web nastavte serverové `WEB_ENQUIRY_CRM_KEY` (schválený token existujúceho LIVE-IN CRM webhooku), `WEB_ENQUIRY_RESEND_KEY` (odosielací kľúč s čo najužším rozsahom), `WEB_ENQUIRY_FROM` (overený odosielateľ) a `WEB_ENQUIRY_TO` (schválené interné schránky). Nevkladať kľúče do GitHubu, chatu ani do klientskych premenných. `WEB_ENQUIRY_ORIGINS` možno použiť na povolenie výlučne konkrétneho preview originu; nezadávať hviezdičku.
2. Na POST /api/web-enquiry zapnite trvalý limit na Vercel Firewall alebo porovnateľnú ochranu a overte 429. Origin a skryté pole sú doplnková ochrana, nie náhrada rate limitu. Nepoužívať nekontrolovaný verejný preview s produkčnými tajomstvami.
3. So súhlasom tímu pošlite jeden jasne označený syntetický dopyt cez verejný formulár. Potvrďte doručenie do každej schválenej schránky, záznam so zdrojom Web formulár v CRM, pridelenie a stav prvého kontaktu. Overte aj synchronizáciu Asany a skúšku opakovania s rovnakým ID bez opakovaného e-mailu. Pred aktiváciou v produkcii vykonajte overenie na preview.
4. Pri probléme vráťte nasadenie na predchádzajúcu verziu a zachované čiastočné prijatia skontrolujte podľa referenčného ID; neopakujte reálne dopyty naslepo.
