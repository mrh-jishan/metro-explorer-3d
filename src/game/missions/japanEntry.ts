import type { FormDef, Objective, Script, Traveller } from '../types';

/**
 * Entering Japan, shared by Haneda and Narita. Two ways to prepare:
 *  - Visit Japan Web: QR codes for immigration and customs (and the customs e-gates);
 *  - paper: the Disembarkation Card for Foreigner ("ED card") and the Customs
 *    Declaration (Form C No. 5360), filled in at the form desk, handed to the
 *    immigration officer and the staffed customs counter.
 * Paper forms are still accepted, though Japan is moving to digital.
 */
export function traveller(flight: string, from: string, stayAt?: { hotel: string; address: string; phone: string }): Traveller {
  return {
    name: 'MORGAN ALEX', nationality: 'Australia', passport: 'PA4827316', born: '14 MAR 1994', sex: 'M',
    flight, from, stay: '7 days', hotel: 'Hotel Sakura Shinjuku', address: '3-14-5 Shinjuku, Shinjuku-ku, Tokyo', phone: '03-1234-5678', purpose: 'Sightseeing',
    ...stayAt,
  };
}

export function japanForms(t: Traveller): Record<string, FormDef> {
  const fullAddr = `${t.hotel}, ${t.address}, ${t.phone}`;
  const yesNo = (id: string, label: string, why: string, local?: string) => ({ id, label, local, options: ['No', 'Yes'], answer: 'No', why });
  return {
    ed: {
      id: 'ed', title: 'Disembarkation Card for Foreigner', local: '外国人入国記録',
      intro: 'Fill in the ED card in capitals, as in your passport. It\'s handed out on the plane and at the desks before immigration.',
      fields: [
        { id: 'family', label: 'Family name', local: '氏', options: ['MORGAN', 'ALEX', 'AUSTRALIA'], answer: 'MORGAN', why: 'Family name = surname, exactly as in your passport.' },
        { id: 'given', label: 'Given names', local: '名', options: ['ALEX', 'MORGAN'], answer: 'ALEX', why: 'Given names = first name(s).' },
        { id: 'dob', label: 'Date of birth (day · month · year)', local: '生年月日', options: ['14 03 1994', '03 14 1994', '1994 03 14'], answer: '14 03 1994', why: 'The card asks for day, month, year.' },
        { id: 'nat', label: 'Nationality', local: '国籍', options: [t.nationality, 'Japan', t.from], answer: t.nationality, why: 'Nationality is the country that issued your passport.' },
        { id: 'purpose', label: 'Purpose of visit', local: '渡航目的', options: ['Tourism', 'Business', 'Visiting relatives', 'Transit'], answer: 'Tourism', why: 'You\'re here for sightseeing: Tourism.' },
        { id: 'flight', label: 'Last flight no.', local: '到着便名', options: [t.flight, 'Haneda', t.from], answer: t.flight, why: 'The flight number you arrived on.' },
        { id: 'stay', label: 'Intended length of stay', local: '日本滞在予定期間', options: [t.stay, 'Long', 'Not sure'], answer: t.stay, why: 'Give a specific length, e.g. 7 days.' },
        { id: 'addr', label: 'Intended address in Japan', local: '日本の連絡先', options: [fullAddr, t.hotel, 'Tokyo'], answer: fullAddr, why: 'Write the full address and phone number of where you\'ll stay, not just "Tokyo".' },
        yesNo('q1', 'Any history of deportation or refusal of entry into Japan?', 'Answer truthfully; for you it\'s No.'),
        yesNo('q2', 'Any history of a criminal conviction (in any country)?', 'Answer truthfully; for you it\'s No.'),
        yesNo('q3', 'Carrying controlled substances, guns, bladed weapons or gunpowder?', 'Answer truthfully; for you it\'s No.'),
        { id: 'sign', label: 'Signature', local: '署名', options: ['Signed, as in my passport', 'Left blank'], answer: 'Signed, as in my passport', why: 'The card must be signed.' },
      ],
      done: [{ flag: 'ed-card', sfx: 'ok', say: 'ED card complete. Now the customs declaration.', tone: 'good' }],
    },
    customs: {
      id: 'customs', title: 'Customs Declaration', local: '携帯品・別送品申告書 (C 5360)',
      intro: 'One per family. Answer A, B and C, then sign. If you answer "Yes" to any of A, also list the items on the back.',
      fields: [
        { id: 'name', label: 'Name', options: [t.name, t.hotel], answer: t.name, why: 'Your name as in your passport.' },
        { id: 'flight', label: 'Flight no.', options: [t.flight, t.from], answer: t.flight, why: 'Your arrival flight.' },
        { id: 'from', label: 'Departure from', options: [t.from, 'Tokyo'], answer: t.from, why: 'Where your flight came from.' },
        { id: 'addr', label: 'Address in Japan', options: [`${t.hotel}, ${t.address}`, 'Tokyo'], answer: `${t.hotel}, ${t.address}`, why: 'Where you\'re staying.' },
        yesNo('a1', 'A1. Items prohibited in Japan (drugs, firearms, counterfeit goods)?', 'Nothing prohibited: No.'),
        yesNo('a2', 'A2. Restricted items (fruit, plants, meat, animal products)?', 'If you carry beef jerky or fresh fruit, that\'s Yes. You have none: No.'),
        yesNo('a3', 'A3. Goods over the duty-free allowance?', 'Within your allowance: No.'),
        yesNo('a4', 'A4. Commercial goods or samples?', 'None: No.'),
        yesNo('a5', 'A5. Items carried for someone else?', 'None: No.'),
        yesNo('b', 'B. Cash or securities over ¥1,000,000 equivalent?', 'You carry less: No.'),
        yesNo('c', 'C. Unaccompanied baggage (sent separately)?', 'Nothing shipped separately: No.'),
        { id: 'sign', label: 'Signature', options: ['Signed', 'Left blank'], answer: 'Signed', why: 'Sign the declaration.' },
      ],
      done: [{ flag: 'customs-form' }, { flag: 'docs-paper' }, { flag: 'docs', sfx: 'ok', say: 'Both paper forms done. Hand the ED card to the immigration officer.', tone: 'good' }],
    },
  };
}

export function japanEntryScripts(o: { flight: string; carousel: string; otherFlight: string; otherCarousel: string }): Record<string, Script> {
  return {
    docs: {
      id: 'docs', title: 'Form desk', sub: '書類記入台 · Entry documents', tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'Before immigration, have your entry documents ready. Did you register on **Visit Japan Web** before flying?', options: [
        { t: 'Yes: open the Visit Japan Web QR codes on my phone', show: '!docs&!ed-card', effects: [{ flag: 'docs-qr' }, { flag: 'docs', say: 'QR codes ready: one for immigration, one for customs.', tone: 'good' }], next: null },
        { t: 'No: fill in the paper ED card', sub: '外国人入国記録', show: '!docs&!ed-card', form: 'ed' },
        { t: 'Fill in the customs declaration', sub: '携帯品・別送品申告書', show: 'ed-card&!customs-form', form: 'customs' },
        { t: 'All set', show: 'docs', next: null },
      ] }],
    },
    immigration: {
      id: 'immigration', title: 'Immigration', sub: '入国審査', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Next, please. Passport, please.', local: 'パスポートをお願いします。' }, options: [],
          action: { kind: 'drag', prompt: 'Hand your passport (with the QR code or ED card) to the officer', item: '🛂', itemLabel: 'Passport + documents', target: '👮', targetLabel: 'Officer', done: '(You hand over your passport and entry documents.)', next: 'b' } },
        { id: 'b', staff: { text: 'Both index fingers on the scanner, please.', local: '両手の人差し指をのせてください。' }, options: [],
          action: { kind: 'hold', prompt: 'Place both index fingers on the scanner and hold', target: '☝️☝️', targetLabel: 'Fingerprint scanner', seconds: 1.6, done: '(Fingerprints scanned.)', next: 'c' } },
        { id: 'c', staff: { text: 'Please look at the camera.', local: 'カメラを見てください。' }, options: [],
          action: { kind: 'hold', prompt: 'Hat and glasses off. Look at the camera and hold still', target: '📷', targetLabel: 'Camera', seconds: 1.2, done: '(Photo taken.)', next: 'd' } },
        { id: 'd', staff: { text: 'What is the purpose of your visit?' }, options: [{ t: 'Sightseeing', next: 'e' }, { t: 'Visiting friends', next: 'e' }] },
        { id: 'e', staff: { text: 'How long will you stay?' }, options: [{ t: 'Seven days', next: 'f' }] },
        { id: 'f', staff: { text: 'Welcome to Japan.', local: 'ようこそ日本へ。' }, text: 'A landing permission sticker goes into your passport.', options: [
          { t: 'Arigatō gozaimasu', sub: 'Thank you', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'immigration', say: 'Landing permission granted. On to baggage claim.', tone: 'good' }], next: null },
        ] },
      ],
    },
    bag: {
      id: 'bag', title: `Carousel ${o.carousel}`, sub: o.flight, tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'Bags tumble onto the belt. Lots of black suitcases look alike: yours has the tag **MORGAN**.', options: [
        { t: 'Grab the first black suitcase', effects: [{ say: 'Check the tag first: taking someone else\'s bag is a common (and awkward) mistake.', tone: 'bad', sfx: 'fail' }] },
      ], action: { kind: 'drag', prompt: 'Lift your suitcase (tag: MORGAN) off the belt onto a trolley', item: '🧳', itemLabel: 'Tag: MORGAN', target: '🛒', targetLabel: 'Trolley', effects: [{ flag: 'bag', say: 'Bag collected. Customs is straight ahead.', tone: 'good' }], next: null } }],
    },
    wrongbag: { id: 'wrongbag', title: `Carousel ${o.otherCarousel}`, sub: o.otherFlight, tone: 'light', start: 'a', screens: [{ id: 'a', text: `This carousel is for another flight. Check the board: your flight **${o.flight}** is on **carousel ${o.carousel}**.`, options: [{ t: 'OK', next: null }] }] },
    customs: {
      id: 'customs', title: 'Customs e-gate', sub: '税関 電子申告ゲート', tone: 'kiosk', start: 'a',
      screens: [
        { id: 'a', title: 'Electronic declaration', options: [
          { t: 'I have something to declare', effects: [{ say: 'Use the staffed counter (red) to declare goods.', tone: 'info' }] },
        ], action: { kind: 'drag', prompt: 'Place your phone (customs QR) and passport photo page on the scanner', item: '📱🛂', itemLabel: 'QR + passport', target: '▭', targetLabel: 'Scanner', next: 'b' } },
        { id: 'b', title: 'Face recognition', text: 'Baggage may still be inspected by an officer.', options: [],
          action: { kind: 'hold', prompt: 'Look at the camera and hold still', target: '📷', targetLabel: 'Camera', seconds: 1.2, effects: [{ flag: 'customs', opengate: true, say: 'The gate opens. Welcome to Japan!', tone: 'good' }], next: null } },
      ],
    },
    customsdesk: {
      id: 'customsdesk', title: 'Customs inspection', sub: '税関検査場', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Passport and declaration form, please.', local: 'パスポートと申告書をお願いします。' }, options: [],
          action: { kind: 'drag', prompt: 'Hand your passport and the signed customs form to the officer', item: '🛂📄', itemLabel: 'Passport + form', target: '👮', targetLabel: 'Customs officer', done: '(You hand over your passport and declaration.)', next: 'b' } },
        { id: 'b', staff: { text: 'Is this your bag? Anything to declare: alcohol, tobacco, food?' }, options: [
          { t: 'No, nothing to declare', effects: [{ log: { who: 'note', text: 'Officers may ask to look inside; open your bag calmly if asked.' } }], next: 'c' },
        ] },
        { id: 'c', staff: { text: 'Thank you. Welcome to Japan.', local: 'ありがとうございました。' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'customs', opengate: true, say: 'The officer opens the gate. Walk through: welcome to Japan!', tone: 'good' }], next: null }] },
      ],
    },
  };
}

/** The first objectives of a Japanese airport arrival (prefix: location ids). */
export function japanEntryObjectives(p: { imm: string; bag: string; flight: string; carousel: string }): Objective[] {
  return [
    { id: 'docs', location: p.imm, target: 'forms', flag: 'docs', text: 'Get your entry documents ready at the form desk', hint: 'Visit Japan Web QR codes on your phone, or the paper ED card and customs declaration.' },
    { id: 'imm', location: p.imm, target: 'officer', flag: 'immigration', text: 'Clear immigration in the Foreign Passports lane', hint: 'Passport plus QR code or ED card; fingerprints and a photo are taken.' },
    { id: 'bag', location: p.bag, target: `carousel-${p.carousel}`, flag: 'bag', text: `Collect your bag (flight ${p.flight})`, hint: `Check the board: ${p.flight} is on carousel ${p.carousel}.` },
    { id: 'customs', when: 'docs-qr', location: p.bag, target: 'customs', flag: 'customs', text: 'Clear customs at the e-gates', hint: 'Scan your Visit Japan Web QR code and IC passport; the gate checks your face.' },
    { id: 'customs2', when: 'docs-paper', location: p.bag, target: 'customs-desk', flag: 'customs', text: 'Hand your customs form to an officer at the inspection counter', hint: 'The e-gates need the Visit Japan Web QR code; with a paper form, use the staffed counter.' },
  ];
}
