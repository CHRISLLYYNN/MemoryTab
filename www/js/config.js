// fixed words printed inside the 4R & receipt templates (editable in Admin → Branding → Template Words)
const DEFAULT_4R_WORDS = {
  // General 4R Layout A–K words
  header: "P H O T O B O O T H   M E M O R I E S",
  boarding: "E-BOARDING PASS",
  keep: "KEEP THIS MEMORY",
  cutHere: "CUT HERE",
  magazine: "SMILE, YOU ARE FAMOUS!",
  postcard: "Wish you were here!",
  polaroid1: "our favourite",
  polaroid2: "better together",
  polaroid3: "one more time",
  customLabel: "Custom Design",

  // Receipt: Newspaper (MEMORY TAB NEWS — 3 photos)
  rNewsMasthead: "MEMORY TAB NEWS",
  rNewsEdition: "NEWSPAPER EDITION",
  rNewsPublisher: "MEMORY TAB STUDIO",
  rNewsYear: "2026",
  rNewsHeadline: "BY THE BESTIES",
  rNewsSubhead: "UNFILTERED EDITION",
  rNewsStory: "We laughed. A lot. Probably too loud, probably for no reason. But somehow, every random moment with them turned into a core memory. Different personalities, same humor. Same safe place. Same \"let's take one more photo.\" Not just besties— this is bestie lore.",
  rNewsQuote: "\"Friendship that understands the assignment.\"\nCertified bestie behavior\nNo bad vibes allowed\nArchive-worthy friendship",
  rNewsPage: "PAGE 01",

  // Receipt: Life in Grid (6 photos)
  gridLead: "Life in",
  gridScript: "grid",
  gridBrand: "MEMORY TAB",
  gridDate: "2026",

  // Receipt: Music Player (2 photos)
  spotifyBrand: "Memory Tab",
  spotifyTitle: "Memory Tab",
  spotifySubtitle: "Captured in the moment",
  spotifyTimeLeft: "2:30",
  spotifyTimeRight: "4:20",

  // 4R L: Cinema Ticket
  cinemaTitle: "CINEMA",
  cinemaTicket: "TICKET",
  cinemaAdmit: "ADMIT ONE",
  cinemaStubNo: "45612389",
  cinemaDate: "2026",
  cinemaMiniNo: "9891102",
  cinemaBrand: "Memory Tab",

  // 4R M: Movie Ticket
  movieTitle: "Movie",
  movieDay: "Now Showing",
  movieTime: "19:30",
  movieRowLabel: "Row",
  movieRow: "01",
  movieSeatLabel: "Seat",
  movieSeat: "23",
  movieTicker: "MEMORY TAB",
  movieAdmit: "ADMIT MORE",

  // 4R N: Day Pass
  dayPass: "DAY PASS",

  // 4R O: Pixel Booth
  pixelBrand: "MEMORY TAB",
  pixelScript1: "Special",
  pixelScript2: "Day",

  // 4R P: Boarding Pass
  boardingTitle: "BOARDING PASS",
  boardingAirline: "MEMORY",
  boardingAirlineSub: "Tab",
  boardingLany: "Memory Tab",
  boardingAirTicket: "AIRTICKET",
  boardingPassenger: "MT-01",
  boardingClass: "STUDIO",
  boardingFlight: "MT-0424",
  boardingGate: "08",
  boardingSeat: "20",
  boardingDate: "BOARDING NOW",
  boardingMsgLabel: "MESSAGE:",
  boardingMsg: "Capturing every\nsmile and candid\nmoment together",

  // 4R Q: Playlist
  playlist: "Memory Tab Playlist",
  song1: "GOLDEN HOUR",
  artist1: "Memory Tab",
  song2: "BEST MEMORIES",
  artist2: "Studio Sessions",
  btnStop: "⏹",
  btnPlay: "▶",
  btnNext: "⏭",

  // 4R R: Memory Tab News (4 poses)
  newsTitle: "Memory Tab News",
  newsLead: "Moments in every frame",
  newsHeadline: "MEMORY TAB",
  newsFooter: "Memory Tab",

  // 4R S: Catch Yours
  catchTitle: "Catch",
  catchTitle2: "Yours",
  catchNote: "Chilling out",
  catchPhotoBrand: "MEMORY\nTAB",
  catchSub: "PHOTO\nTICKET",
  catchPassNo: "No. 001064",
  catchColDay: "Day",
  catchColMonth: "Month",
  catchColYear: "Year",
  catchColDest: "Destination",

  // 4R T: A Tiny Archive
  tinyArchiveCaption: "A tiny archive",

  // 4R U: Breaking News (2x6x2)
  bnTitle: "BREAKING NEWS",
  bnDate: "EDITION 01",
  bnBrand: "Memory Tab",
  bnLocation: "Studio Edition",
  bnHeadline: "FRAMED BEYOND\nTHE ORDINARY",
  bnCol1Body: "Filled with stylish outfits and confident poses, the crew set a new standard for what playful snapshots should look like. Friends stepped into the booth, framed their best angles, and walked away with keepsakes worth keeping.",
  bnKicker: "SOMEONE HAS\nBEEN SNAPPED\nIN A COOL\nPHOTO BOOTH\nAT MEMORY TAB",
  bnCol2Drop: "A",
  bnCol2Body: "t the corner studio, friends gathered to freeze a fleeting afternoon into crisp newsprint keepsakes. With every flash of the shutter, candid laughter turned into front-page memories stamped in style.",
  bnFooter: "MEMORY TAB STUDIO",

  // 4R V: Retro Social Strip
  frTab1: "Home",
  frTab2: "Memory Tab",
  frTab3: "Social",
  frBanner: "Posts",
  frProfile: "Profile",
  frProfileSub: "you",
  frEditProfile: "Edit Profile",
  frCaption: "Nostalgia hits hard with this one\nBEST DAY EVER",
  frCommentsHead: "Comments",
  frComment1User: "Memory Tab",
  frComment1Text: "IT'S NICE :)",
  frComment2User: "Bestie",
  frComment2Text: "frame this forever!",

  // 4R W: Memory Call
  bcBadge1: "Memory",
  bcBadge2: "Call",

  // 4R X: Lyric Player Strip
  picBrand: "MEMORY TAB",
  picSub: "the\nPhoto Studio",
  picSong: "Golden Hour",
  picArtist: "Memory Tab",
  picTimeStart: "0:08",
  picTimeEnd: "-2:55",
  picLyricsTitle: "Lyrics",
  picLyricsBody: "Here together\nevery frame glows warm\nLaughing in the booth\nkeeps the moment alive",

  // 4R Y: Certificate of Status
  certStamp: "APPROVED",
  certTitle: "CERTIFICATE OF STATUS",
  certNo1: "NO. 001",
  certNo2: "NO. 002",
  certNameLabel: "Name",
  certDateLabel: "Date Issued",
  certStatusHeading: "Status Options (Circle One)",
  certOpt1: "Active",
  certOpt2: "Ongoing",
  certOpt3: "Timeless",
  certPostBox: "POST BOX",

  // 4R Z: Receipt Cut Strip
  rcHeading: "RECEIPT",
  rcSubheading: "great memories captured here",
  rcColHead: "No.  Item Unit    price    Qty.  Price",
  rcLine1: "1 LITTLE MOMENT, BIG MEMORY",
  rcLine2: "2 HEARTS BEATING AS 1",
  rcLine3: "4 EVER WOULDN'T BE LONG ENOUGH",
  rcFooter: "Have A Nice Day :)",
  rcBarcodeNum: "0 35545 62336 78 1",
  rcHandle: "@memory.tab",

  // 4R AA: Love Story Stars Player
  lsSong: "Love Story",
  lsArtist: "Memory Tab",

  // 4R AB: Leopard Polaroids
  leoCap1: "a day to remember",
  leoDate1: "02.03.2026",
  leoCap2: "double the trouble",
  leoDate2: "15.03.2026",
  leoCap3: "memories with you",
  leoDate3: "27.03.2026",

  // 4R AC: Film Negative (4 poses)
  fnBrand: "MEMORY TAB FILM",
  fnNum1: "13",
  fnNum2: "13 A",
  fnNum3: "14",
  fnNum4: "14 A",

  // 4R AD: Viewfinder (4 poses)
  vfPrompt: "photo? take here",
  vfTimecode: "01:04:10:06",
  vfDate: "MEMORY TAB",

  // 4R AE: Do / Do Not (9 poses)
  ddTitle: "Do / Do not",
  ddDate: "2026",
  ddSub: "We're the chorus of our youth. Sing it, shout it, save it\nthis is how our story gets written",
  ddCap1: "That's Right",
  ddCap2: "Too close",
  ddCap3: "Too cool ?",
  ddCap4: "No duck face",
  ddCap5: "No headset",
  ddCap6: "No side face",
  ddCap7: "Stop hiding !",
  ddCap8: "No messy hair",
  ddCap9: "No wink",
  ddFootBrand: "MEMORY TAB",
  ddFootCopy: "Press play on our youth. A smile, a moment, a memory in motion.\nWe collect the laughter, the flash, and the joy of today",
  ddBadgeTop: "LET'S ENJOY OUR YOUTH",
  ddBadgeBot: "LOVE YOUTH FOREVER",

  // 4R AF: Daily Report (6 poses)
  drEdition: "SPECIAL\nEDITION",
  drMasthead: "Memory Tab",
  drRightTag: "DAILY\nREPORT",
  drSubLeft: "MEMORY TAB STUDIO",
  drSubMid: "MEMORIES IN EVERY FRAME",
  drSubDate: "EDITION 01",
  drHeadline: "ALL ABOUT US",
  drCardYear: "2026",
  drCardScript: "Memory Tab",
  drCardTag: "MEMORY",
  drCardCity: "STUDIO EDITION",
  drCardQuote: "It isn't just about the pose—it's about the people smiling beside you.",

  // 4R AG: Breaking Edition (4 poses)
  beHandleTop: "@memory.tab",
  beHeadline: "BREAKING NEWS",
  beHandleBot: "memory.tab",
  beDate: "Memory Tab\nStudio Edition",

  // 4R AH: Mart Receipt (3 poses, 2x6x2)
  mrStore: "MEMORY TAB MART",
  mrAddr: "Studio Counter · Booth 01",
  mrTel: "Tel. (00) 0424-0001",
  mrDate: "TODAY",
  mrTime: "SESSION LIVE",
  mrInvoice: "Invoice No. 0424",
  mrItem1: "1  X  PHOTO STRIP 2X6",
  mrPrice1: "INCLUDED",
  mrItem2: "(+)     EXTRA CUTE",
  mrPrice2: "$ 0.00",
  mrItem3: "EXTRA SMILE",
  mrPrice3: "$ 0.00",
  mrTotalPrice: "PRICELESS",
  mrThank: "* THANK YOU *",
  mrHandle: "@memory.tab",

  // 4R AI: Insta Collage (4 poses)
  icUser: "memory.tab",
  icStudioMain: "Memory",
  icStudioDrop: "T",
  icStudioTop: "ab",
  icStudioBot: "booth",

  // 4R AJ: Studio Cinema (4 poses)
  ccTitle: "MEMORY TAB CINEMA",
  ccFilm: "FILM: LOVE IN A SNAPSHOT",
  ccLoc: "Location: Memory Tab",
  ccRoom: "Room: 3",
  ccSeat: "Seat: H7, H8",
  ccClass: "Studio Gold Class",
  ccStubBrand: "Memory Tab",
  ccStubSub: "PHOTOBOOTH",
  ccQuote: "\"Wishing you a wonderful time at Memory Tab!\"",
  ccBowNote: "the\ncutiest !",

  // 4R AK: Glass Player (3 poses, 2x6x2)
  gpApp: "Memory Tab",
  gpTitle: "Snap First, Smile Forever",
  gpArtist: "Memory Tab",
  gpTimeStart: "0.15",
  gpTimeEnd: "-4.20",

  // 4R AL: Calendar 2027 (3 poses)
  calBrand: "Memory Tab",
  calTagLeft: "365 Days of Memories",
  calTagRight: "MEMORY TAB EDITION",
  calTitle: "Memory Tab Calendar",
  calYear: "2027",

  // 4R AM: Memory Receipt (5 poses)
  lyBrand: "MEMORY TAB",
  lyTitle: "RECEIPT",
  lyItems: "99 ×|INSIDE JOKES\n1 ×|QUALITY TIME\n∞ ×|HAPPINESS",
  lyNextFrame: "SEE YOU IN THE NEXT FRAME!",
  lySubtotal: "PRICELESS",
  lyDiscount: "100% (GOOD VIBES)",
  lyTotal: "THANK YOU ♡",
  lyPolicyHead: "RETURN POLICY",
  lyPolicyBody: "MOMENTS ARE NON-REFUNDABLE.\nPLEASE KEEP THIS RECEIPT FOREVER.",

  // 4R AN: Flight Pass (4 poses)
  fpAirline: "MEMORY AIR",
  fpFrom: "MT",
  fpTo: "4EV",
  fpFlight: "MT 0424",
  fpGate: "15",
  fpSeat: "18A",
  fpDepDate: "TODAY",
  fpDepTime: "BOARDING",
  fpMargin: "MEMORY TAB",
  fpDestVal: "FOREVER",
  fpFootDate: "STUDIO EDITION",
  fpBoothVal: "MEMORY TAB",

  // 4R AO: Memory Gram (4 poses)
  mgName: "Memory Tab",
  mgHandle: "memory.tab",
  mgPill: "Book your booth",
  mgPosts: "128",
  mgFollowers: "4,820",
  mgFollowing: "212",
  mgBio1: "Receipt & colour photobooth",
  mgBio2: "Four frames, one moment.",
  mgLikes: "1,204 likes",
  mgCaption: "Four frames, one moment. Colour strips printed while you wait.",
  mgTags: "#memorytab #photobooth #colourstrip",
  mgTime: "JUST NOW",
  mgFootLeft: "RECEIPT & COLOUR PHOTOBOOTH",
  mgFootRight: "SESSION 0424",

  // Editorial Receipt Collection (12 new thermal receipt templates)
  rcEdTag: "SEOUL EDITION",
  rcEdNo: "NO. 0424",
  rcEdCaption: "Quiet moments, kept in print.",
  rcRomEyebrow: "TWO FRAMES, ONE MEMORY",
  rcRomScript: "forever",
  rcFilmLabel: "35MM · ISO 400",
  rcFilmRoll: "MT-0424",
  rcFilmNote: "FINE GRAIN MONOCHROME ARCHIVE",
  rcVinBadge: "EST. 2025",
  rcVinSub: "A keepsake in print",
  rcWedEyebrow: "CELEBRATING",
  rcWedMonogram: "M & T",
  rcWedNote: "Thank you for sharing our day.",
  rcBdayPill: "CELEBRATION ISSUE",
  rcBdaySub: "ANOTHER CHAPTER IN FULL COLOR",
  rcBdayNote: "Make a wish and keep this strip.",
  rcBlkEyebrow: "BLACK LABEL",
  rcBlkEdition: "ARCHIVE EDITION · 01",
  rcBlkNote: "RESERVED PRINT",
  rcSumEyebrow: "COASTAL EDITION",
  rcSumMood: "GOLDEN HOUR",
  rcSumLight: "NATURAL",
  rcSumNote: "Sun-warmed days & easy laughter.",
  rcDiaEntry: "ENTRY 04",
  rcDiaNote: "Notes from a day worth remembering.",
  rcArcNo: "ARC-0424",
  rcArcSubject: "PORTRAIT STUDY",
  rcArcNote: "Preserved on thermal archive paper.",
  rcPasEyebrow: "SOFT STUDIO SERIES",
  rcPasDivider: "MOMENT 01  ·  MOMENT 02",
  rcPasNote: "Softly captured, always remembered.",
  rcSigEyebrow: "SIGNATURE COLLECTION",
  rcSigEdition: "EDITION IV",
  rcSigSub: "FINE PRINT PHOTOBOOTH STUDIO"
};

const TEMPLATE_WORD_GROUPS = [
  {
    title: "L · Cinema Ticket (4R)",
    fields: [
      { key: "cinemaTitle", label: "Main title line 1", max: 20 },
      { key: "cinemaTicket", label: "Main title line 2", max: 20 },
      { key: "cinemaAdmit", label: "Subtitle", max: 24 },
      { key: "cinemaStubNo", label: "Top stub number", max: 16 },
      { key: "cinemaDate", label: "Date on strip", max: 24 },
      { key: "cinemaMiniNo", label: "Mini ticket number", max: 16 },
      { key: "cinemaBrand", label: "Bottom cursive signature", max: 28 }
    ]
  },
  {
    title: "M · Movie Ticket (4R)",
    fields: [
      { key: "movieTitle", label: "Script header", max: 24 },
      { key: "movieDay", label: "Date line", max: 32 },
      { key: "movieTime", label: "Showtime", max: 16 },
      { key: "movieRowLabel", label: "Row label", max: 12 },
      { key: "movieRow", label: "Row number", max: 12 },
      { key: "movieSeatLabel", label: "Seat label", max: 12 },
      { key: "movieSeat", label: "Seat number", max: 12 },
      { key: "movieTicker", label: "Repeated micro brand", max: 20 },
      { key: "movieAdmit", label: "Footer text", max: 28 }
    ]
  },
  {
    title: "O · Pixel Booth (4R)",
    fields: [
      { key: "pixelBrand", label: "Top / bottom pixel brand", max: 24 },
      { key: "pixelScript1", label: "Script word 1", max: 20 },
      { key: "pixelScript2", label: "Script word 2", max: 20 }
    ]
  },
  {
    title: "P · Boarding Pass (4R)",
    fields: [
      { key: "boardingTitle", label: "Spine title 1", max: 24 },
      { key: "boardingAirline", label: "Spine mark primary", max: 16 },
      { key: "boardingAirlineSub", label: "Spine mark subscript", max: 16 },
      { key: "boardingLany", label: "Spine cursive tag", max: 20 },
      { key: "boardingAirTicket", label: "Spine bottom label", max: 20 },
      { key: "boardingPassenger", label: "Passenger code", max: 24 },
      { key: "boardingClass", label: "Class", max: 20 },
      { key: "boardingFlight", label: "Flight number", max: 20 },
      { key: "boardingGate", label: "Gate", max: 12 },
      { key: "boardingSeat", label: "Seat", max: 12 },
      { key: "boardingDate", label: "Date & Boarding time", max: 24 },
      { key: "boardingMsgLabel", label: "Message heading", max: 20 },
      { key: "boardingMsg", label: "Side message (multi-line)", type: "textarea", rows: 3, max: 140 }
    ]
  },
  {
    title: "Q · Playlist (4R)",
    fields: [
      { key: "playlist", label: "Playlist header", max: 40 },
      { key: "song1", label: "Left song title", max: 40 },
      { key: "artist1", label: "Left artist", max: 40 },
      { key: "song2", label: "Right song title", max: 40 },
      { key: "artist2", label: "Right artist", max: 40 }
    ]
  },
  {
    title: "R · Memory Tab News (4R)",
    fields: [
      { key: "newsTitle", label: "Newspaper masthead", max: 32 },
      { key: "newsLead", label: "Script lead-in line", max: 36 },
      { key: "newsHeadline", label: "Bold uppercase headline", max: 32 },
      { key: "newsFooter", label: "Bottom script signature", max: 28 }
    ]
  },
  {
    title: "S · Catch Yours (4R)",
    fields: [
      { key: "catchTitle", label: "Top script line 1", max: 20 },
      { key: "catchTitle2", label: "Top script line 2", max: 20 },
      { key: "catchNote", label: "Middle Polaroid handwriting", max: 32 },
      { key: "catchPhotoBrand", label: "Bottom Polaroid corner label", type: "textarea", rows: 2, max: 28 },
      { key: "catchSub", label: "Ticket heading", type: "textarea", rows: 2, max: 28 },
      { key: "dayPass", label: "Day Pass stub label", max: 20 },
      { key: "catchPassNo", label: "Ticket number", max: 20 },
      { key: "catchColDay", label: "Ticket column 1", max: 14 },
      { key: "catchColMonth", label: "Ticket column 2", max: 14 },
      { key: "catchColYear", label: "Ticket column 3", max: 14 },
      { key: "catchColDest", label: "Ticket column 4", max: 18 }
    ]
  },
  {
    title: "T · A Tiny Archive (4R 2×6×2)",
    fields: [
      { key: "tinyArchiveCaption", label: "Italic script caption", max: 36 }
    ]
  },
  {
    title: "U · Breaking News (4R 2×6×2)",
    fields: [
      { key: "bnTitle", label: "Top newspaper banner", max: 28 },
      { key: "bnDate", label: "Header date", max: 20 },
      { key: "bnBrand", label: "Center diamond badge text", max: 20 },
      { key: "bnLocation", label: "Header location", max: 24 },
      { key: "bnHeadline", label: "Middle uppercase headline", type: "textarea", rows: 2, max: 60 },
      { key: "bnCol1Body", label: "Middle-right article column", type: "textarea", rows: 3, max: 260 },
      { key: "bnKicker", label: "Bottom-left bold lines", type: "textarea", rows: 4, max: 120 },
      { key: "bnCol2Drop", label: "Drop-cap first letter", max: 2 },
      { key: "bnCol2Body", label: "Bottom-right story text (after drop-cap)", type: "textarea", rows: 3, max: 280 },
      { key: "bnFooter", label: "Bottom credit line", max: 32 }
    ]
  },
  {
    title: "V · Retro Social Profile (4R 2×6×2)",
    fields: [
      { key: "frTab1", label: "Top tab 1", max: 16 },
      { key: "frTab2", label: "Top tab 2", max: 18 },
      { key: "frTab3", label: "Top tab 3", max: 16 },
      { key: "frBanner", label: "Top bar title", max: 20 },
      { key: "frProfile", label: "Profile heading", max: 20 },
      { key: "frProfileSub", label: "Sub-handle under Profile", max: 16 },
      { key: "frEditProfile", label: "Right action label", max: 20 },
      { key: "frCaption", label: "Post caption (multi-line)", type: "textarea", rows: 2, max: 100 },
      { key: "frCommentsHead", label: "Comments header", max: 20 },
      { key: "frComment1User", label: "Comment 1 author", max: 24 },
      { key: "frComment1Text", label: "Comment 1 text", max: 40 },
      { key: "frComment2User", label: "Comment 2 author", max: 24 },
      { key: "frComment2Text", label: "Comment 2 text", max: 40 }
    ]
  },
  {
    title: "W · Memory Call Dots (4R 2×6×2)",
    fields: [
      { key: "bcBadge1", label: "Heart badge line 1", max: 18 },
      { key: "bcBadge2", label: "Heart badge line 2", max: 18 }
    ]
  },
  {
    title: "X · Lyric Player Strip (4R 2×6×2)",
    fields: [
      { key: "picBrand", label: "Top bold brand", max: 24 },
      { key: "picSub", label: "Venue subtitle", type: "textarea", rows: 2, max: 40 },
      { key: "picSong", label: "Song title", max: 36 },
      { key: "picArtist", label: "Artist name", max: 36 },
      { key: "picTimeStart", label: "Elapsed time", max: 10 },
      { key: "picTimeEnd", label: "Remaining time", max: 10 },
      { key: "picLyricsTitle", label: "Lyrics card title", max: 16 },
      { key: "picLyricsBody", label: "Lyrics lines (multi-line)", type: "textarea", rows: 4, max: 200 }
    ]
  },
  {
    title: "Y · Certificate of Status (4R 2×6×2)",
    fields: [
      { key: "certStamp", label: "Red corner stamp", max: 18 },
      { key: "certTitle", label: "Certificate heading", max: 36 },
      { key: "certNo1", label: "Left strip number", max: 16 },
      { key: "certNo2", label: "Right strip number", max: 16 },
      { key: "certNameLabel", label: "Name field label", max: 18 },
      { key: "certDateLabel", label: "Date field label", max: 20 },
      { key: "certStatusHeading", label: "Status options heading", max: 34 },
      { key: "certOpt1", label: "Checkbox 1 label", max: 18 },
      { key: "certOpt2", label: "Checkbox 2 label", max: 18 },
      { key: "certOpt3", label: "Checkbox 3 label", max: 18 },
      { key: "certPostBox", label: "Post box mark", max: 18 }
    ]
  },
  {
    title: "Z · Receipt Strip (4R 2×6×2)",
    fields: [
      { key: "rcHeading", label: "Top heavy title", max: 20 },
      { key: "rcSubheading", label: "Subtitle below title", max: 42 },
      { key: "rcColHead", label: "Table column header", max: 48 },
      { key: "rcLine1", label: "Item line 1", max: 48 },
      { key: "rcLine2", label: "Item line 2", max: 48 },
      { key: "rcLine3", label: "Item line 3", max: 48 },
      { key: "rcFooter", label: "Starred closing note", max: 32 },
      { key: "rcBarcodeNum", label: "Barcode digits", max: 28 },
      { key: "rcHandle", label: "Bottom dark badge handle", max: 32 }
    ]
  },
  {
    title: "AA · Love Story Stars (4R 2×6×2)",
    fields: [
      { key: "lsSong", label: "Song title", max: 32 },
      { key: "lsArtist", label: "Artist name", max: 32 }
    ]
  },
  {
    title: "AB · Leopard Polaroids (4R 2×6×2)",
    fields: [
      { key: "leoCap1", label: "Polaroid 1 caption", max: 32 },
      { key: "leoDate1", label: "Polaroid 1 date", max: 20 },
      { key: "leoCap2", label: "Polaroid 2 caption", max: 32 },
      { key: "leoDate2", label: "Polaroid 2 date", max: 20 },
      { key: "leoCap3", label: "Polaroid 3 caption", max: 32 },
      { key: "leoDate3", label: "Polaroid 3 date", max: 20 }
    ]
  },
  {
    title: "AC · Film Negative (4R 4×6)",
    fields: [
      { key: "fnBrand", label: "Vertical margin label", max: 24 },
      { key: "fnNum1", label: "Frame marker 1", max: 8 },
      { key: "fnNum2", label: "Frame marker 2", max: 8 },
      { key: "fnNum3", label: "Frame marker 3", max: 8 },
      { key: "fnNum4", label: "Frame marker 4", max: 8 }
    ]
  },
  {
    title: "AD · Viewfinder (4R 4×6)",
    fields: [
      { key: "vfPrompt", label: "Bottom-left prompt", max: 28 },
      { key: "vfTimecode", label: "REC timecode overlay", max: 20 },
      { key: "vfDate", label: "Bottom-right date", max: 24 }
    ]
  },
  {
    title: "AE · Do / Do Not (4R 4×6)",
    fields: [
      { key: "ddTitle", label: "Top headline", max: 24 },
      { key: "ddDate", label: "Top-right date", max: 20 },
      { key: "ddSub", label: "Subtitle lines", type: "textarea", rows: 2, max: 140 },
      { key: "ddCap1", label: "Card 1 (O) label", max: 20 },
      { key: "ddCap2", label: "Card 2 label", max: 20 },
      { key: "ddCap3", label: "Card 3 label", max: 20 },
      { key: "ddCap4", label: "Card 4 label", max: 20 },
      { key: "ddCap5", label: "Card 5 label", max: 20 },
      { key: "ddCap6", label: "Card 6 label", max: 20 },
      { key: "ddCap7", label: "Card 7 label", max: 20 },
      { key: "ddCap8", label: "Card 8 label", max: 20 },
      { key: "ddCap9", label: "Card 9 label", max: 20 },
      { key: "ddFootBrand", label: "Footer brand", max: 20 },
      { key: "ddFootCopy", label: "Footer copy", type: "textarea", rows: 2, max: 160 },
      { key: "ddBadgeTop", label: "Ticket badge line 1", max: 30 },
      { key: "ddBadgeBot", label: "Ticket badge line 2", max: 30 }
    ]
  },
  {
    title: "AF · Daily Report (4R 4×6)",
    fields: [
      { key: "drEdition", label: "Top-left tag", type: "textarea", rows: 2, max: 24 },
      { key: "drMasthead", label: "Top center masthead", max: 28 },
      { key: "drRightTag", label: "Top-right tag", type: "textarea", rows: 2, max: 24 },
      { key: "drSubLeft", label: "Sub-bar left", max: 28 },
      { key: "drSubMid", label: "Sub-bar center", max: 44 },
      { key: "drSubDate", label: "Sub-bar date", max: 20 },
      { key: "drHeadline", label: "Main headline", max: 28 },
      { key: "drCardYear", label: "Card year", max: 12 },
      { key: "drCardScript", label: "Card script signature", max: 24 },
      { key: "drCardTag", label: "Card small tag", max: 16 },
      { key: "drCardCity", label: "Card bold city/title", max: 26 },
      { key: "drCardQuote", label: "Card bottom quote", type: "textarea", rows: 2, max: 140 }
    ]
  },
  {
    title: "AG · Breaking Edition (4R 4×6)",
    fields: [
      { key: "beHandleTop", label: "Top script handle", max: 30 },
      { key: "beHeadline", label: "Big serif headline", max: 28 },
      { key: "beHandleBot", label: "Bottom-left credit", max: 30 },
      { key: "beDate", label: "Bottom-right date (2 lines)", type: "textarea", rows: 2, max: 48 }
    ]
  },
  {
    title: "AH · Mart Receipt (4R 2×6×2)",
    fields: [
      { key: "mrStore", label: "Store heading", max: 28 },
      { key: "mrAddr", label: "Store address", max: 40 },
      { key: "mrTel", label: "Telephone line", max: 28 },
      { key: "mrDate", label: "Date", max: 16 },
      { key: "mrTime", label: "Time", max: 16 },
      { key: "mrInvoice", label: "Invoice line", max: 28 },
      { key: "mrItem1", label: "Line item 1", max: 28 },
      { key: "mrPrice1", label: "Price 1", max: 16 },
      { key: "mrItem2", label: "Line item 2", max: 28 },
      { key: "mrPrice2", label: "Price 2", max: 16 },
      { key: "mrItem3", label: "Line item 3", max: 28 },
      { key: "mrPrice3", label: "Price 3", max: 16 },
      { key: "mrTotalPrice", label: "Total amount", max: 16 },
      { key: "mrThank", label: "Thank you banner", max: 24 },
      { key: "mrHandle", label: "Bottom handle", max: 28 }
    ]
  },
  {
    title: "AI · Insta Collage (4R 4×6)",
    fields: [
      { key: "icUser", label: "Profile handle", max: 24 },
      { key: "icStudioMain", label: "Wordmark prefix", max: 16 },
      { key: "icStudioDrop", label: "Large letter", max: 2 },
      { key: "icStudioTop", label: "Wordmark top-right", max: 16 },
      { key: "icStudioBot", label: "Wordmark bottom-right", max: 16 }
    ]
  },
  {
    title: "AJ · Studio Cinema (4R 4×6)",
    fields: [
      { key: "ccTitle", label: "Ticket heading", max: 28 },
      { key: "ccFilm", label: "Film subtitle", max: 36 },
      { key: "ccLoc", label: "Location line", max: 34 },
      { key: "ccRoom", label: "Room line", max: 24 },
      { key: "ccSeat", label: "Seat line", max: 24 },
      { key: "ccClass", label: "Class line", max: 28 },
      { key: "ccStubBrand", label: "Stub brand", max: 24 },
      { key: "ccStubSub", label: "Stub subtitle", max: 20 },
      { key: "ccQuote", label: "Italic note above photos", max: 64 },
      { key: "ccBowNote", label: "Bow sticker caption", type: "textarea", rows: 2, max: 24 }
    ]
  },
  {
    title: "AK · Glass Player (4R 2×6×2)",
    fields: [
      { key: "gpApp", label: "Small app label", max: 20 },
      { key: "gpTitle", label: "Track title", max: 40 },
      { key: "gpArtist", label: "Artist / booth name", max: 32 },
      { key: "gpTimeStart", label: "Elapsed timestamp", max: 10 },
      { key: "gpTimeEnd", label: "Remaining timestamp", max: 10 }
    ]
  },
  {
    title: "AL · Calendar 2027 (4R 4×6)",
    fields: [
      { key: "calBrand", label: "Top sparkle script brand", max: 24 },
      { key: "calTagLeft", label: "Banner left tagline", max: 28 },
      { key: "calTagRight", label: "Banner right label", max: 28 },
      { key: "calTitle", label: "Display masthead", max: 32 },
      { key: "calYear", label: "Calendar year (4 digits)", max: 8 }
    ]
  },
  {
    title: "AM · Memory Receipt (4R 4×6)",
    fields: [
      { key: "lyBrand", label: "Top & bottom dot-matrix brand", max: 16 },
      { key: "lyTitle", label: "Main title", max: 18 },
      { key: "lyItems", label: "Qty|Item lines (3 lines)", type: "textarea", rows: 3, max: 120 },
      { key: "lyNextFrame", label: "Above barcode note", max: 36 },
      { key: "lySubtotal", label: "Subtotal value", max: 24 },
      { key: "lyDiscount", label: "Discount value", max: 28 },
      { key: "lyTotal", label: "Total value", max: 24 },
      { key: "lyPolicyHead", label: "Policy heading", max: 24 },
      { key: "lyPolicyBody", label: "Policy lines", type: "textarea", rows: 2, max: 120 }
    ]
  },
  {
    title: "AN · Flight Pass (4R 4×6)",
    fields: [
      { key: "fpAirline", label: "Airline banner name", max: 22 },
      { key: "fpFrom", label: "Origin code", max: 6 },
      { key: "fpTo", label: "Destination code", max: 6 },
      { key: "fpFlight", label: "Flight number", max: 14 },
      { key: "fpGate", label: "Gate", max: 8 },
      { key: "fpSeat", label: "Seat", max: 8 },
      { key: "fpDepDate", label: "Departure date", max: 14 },
      { key: "fpDepTime", label: "Departure time", max: 14 },
      { key: "fpMargin", label: "Side margin label", max: 24 },
      { key: "fpDestVal", label: "Footer destination", max: 20 },
      { key: "fpFootDate", label: "Footer full date", max: 22 },
      { key: "fpBoothVal", label: "Footer booth name", max: 24 }
    ]
  },
  {
    title: "AO · Memory Gram (4R 4×6)",
    fields: [
      { key: "mgName", label: "Display name", max: 28 },
      { key: "mgHandle", label: "Username handle", max: 28 },
      { key: "mgPill", label: "CTA button label", max: 24 },
      { key: "mgPosts", label: "Posts count", max: 12 },
      { key: "mgFollowers", label: "Followers count", max: 14 },
      { key: "mgFollowing", label: "Following count", max: 12 },
      { key: "mgBio1", label: "Bio line 1", max: 44 },
      { key: "mgBio2", label: "Bio line 2", max: 44 },
      { key: "mgLikes", label: "Likes count line", max: 28 },
      { key: "mgCaption", label: "Post caption", type: "textarea", rows: 2, max: 140 },
      { key: "mgTags", label: "Hashtags line", max: 64 },
      { key: "mgTime", label: "Timestamp", max: 24 },
      { key: "mgFootLeft", label: "Footer left label", max: 36 },
      { key: "mgFootRight", label: "Footer right label", max: 24 }
    ]
  },
  {
    title: "Newspaper — Memory Tab News (Receipt)",
    fields: [
      { key: "rNewsMasthead", label: "Top banner title", max: 32 },
      { key: "rNewsEdition", label: "Sub-bar left text", max: 28 },
      { key: "rNewsPublisher", label: "Sub-bar middle & bottom left", max: 32 },
      { key: "rNewsYear", label: "Year", max: 10 },
      { key: "rNewsHeadline", label: "Big serif headline", max: 36 },
      { key: "rNewsSubhead", label: "Right sub-headline", max: 32 },
      { key: "rNewsStory", label: "Bottom-left article paragraph", type: "textarea", rows: 4, max: 360 },
      { key: "rNewsQuote", label: "Bottom-right gray quote box (multi-line)", type: "textarea", rows: 4, max: 220 },
      { key: "rNewsPage", label: "Bottom-right page label", max: 16 }
    ]
  },
  {
    title: "Life in Grid (Receipt)",
    fields: [
      { key: "gridLead", label: "Top sans prefix", max: 20 },
      { key: "gridScript", label: "Top cursive word", max: 20 },
      { key: "gridBrand", label: "Bottom-left label", max: 30 },
      { key: "gridDate", label: "Bottom-right date", max: 24 }
    ]
  },
  {
    title: "Music Player Strip (Receipt)",
    fields: [
      { key: "spotifyBrand", label: "Top app brand", max: 24 },
      { key: "spotifyTitle", label: "Track / handle name", max: 32 },
      { key: "spotifySubtitle", label: "Artist / subtitle", max: 40 },
      { key: "spotifyTimeLeft", label: "Start timestamp", max: 10 },
      { key: "spotifyTimeRight", label: "End timestamp", max: 10 }
    ]
  },
  {
    title: "Editorial Collection (12 New Receipts)",
    fields: [
      { key: "rcEdTag", label: "Korean Editorial — top left label", max: 28 },
      { key: "rcEdNo", label: "Korean Editorial — top right issue no.", max: 18 },
      { key: "rcEdCaption", label: "Korean Editorial — closing caption", max: 60 },
      { key: "rcRomEyebrow", label: "Minimal Romance — top caption", max: 36 },
      { key: "rcRomScript", label: "Minimal Romance — script accent word", max: 24 },
      { key: "rcFilmLabel", label: "Film Archive — stock label", max: 24 },
      { key: "rcFilmRoll", label: "Film Archive — roll code", max: 18 },
      { key: "rcFilmNote", label: "Film Archive — bottom note", max: 48 },
      { key: "rcVinBadge", label: "Vintage Memories — crest badge", max: 20 },
      { key: "rcVinSub", label: "Vintage Memories — subtitle", max: 40 },
      { key: "rcWedEyebrow", label: "Modern Wedding — eyebrow line", max: 30 },
      { key: "rcWedMonogram", label: "Modern Wedding — monogram (e.g. A & B)", max: 12 },
      { key: "rcWedNote", label: "Modern Wedding — thank-you line", max: 56 },
      { key: "rcBdayPill", label: "Birthday Diary — top pill text", max: 28 },
      { key: "rcBdaySub", label: "Birthday Diary — subtitle", max: 44 },
      { key: "rcBdayNote", label: "Birthday Diary — closing note", max: 56 },
      { key: "rcBlkEyebrow", label: "Black Label — top label", max: 24 },
      { key: "rcBlkEdition", label: "Black Label — edition line", max: 30 },
      { key: "rcBlkNote", label: "Black Label — footer tag", max: 30 },
      { key: "rcSumEyebrow", label: "Summer Journal — subtitle", max: 28 },
      { key: "rcSumMood", label: "Summer Journal — mood value", max: 20 },
      { key: "rcSumLight", label: "Summer Journal — light value", max: 20 },
      { key: "rcSumNote", label: "Summer Journal — journal note", max: 56 },
      { key: "rcDiaEntry", label: "Photo Diary — entry number", max: 18 },
      { key: "rcDiaNote", label: "Photo Diary — diary line note", max: 60 },
      { key: "rcArcNo", label: "Memory Archive — archive number", max: 18 },
      { key: "rcArcSubject", label: "Memory Archive — subject", max: 26 },
      { key: "rcArcNote", label: "Memory Archive — catalog note", max: 60 },
      { key: "rcPasEyebrow", label: "Soft Pastel — top caption", max: 30 },
      { key: "rcPasDivider", label: "Soft Pastel — center divider text", max: 36 },
      { key: "rcPasNote", label: "Soft Pastel — closing caption", max: 56 },
      { key: "rcSigEyebrow", label: "Signature Collection — eyebrow", max: 30 },
      { key: "rcSigEdition", label: "Signature Collection — edition", max: 18 },
      { key: "rcSigSub", label: "Signature Collection — studio subtitle", max: 40 }
    ]
  },
  {
    title: "4R Gallery A–K Words",
    fields: [
      { key: "header", label: "Small line at top of A–K 4R photos", max: 60 },
      { key: "boarding", label: "Cut Strip — boarding pass heading", max: 40 },
      { key: "keep", label: "Cut Strip — note on each piece", max: 40 },
      { key: "cutHere", label: "Cut line label", max: 20 },
      { key: "magazine", label: "Magazine — big headline", max: 50 },
      { key: "postcard", label: "Postcard — default note", max: 60 },
      { key: "polaroid1", label: "Polaroids — caption 1", max: 30 },
      { key: "polaroid2", label: "Polaroids — caption 2", max: 30 },
      { key: "polaroid3", label: "Polaroids — caption 3", max: 30 },
      { key: "customLabel", label: "Gallery custom design badge label", max: 40 }
    ]
  }
];

function mtStudioBrand() {
  if (typeof config === 'undefined') return 'Memory Tab';
  const studio = String(config.studioName || '').trim();
  if (studio && !/^encantar$/i.test(studio)) return studio;
  const activePreset = (typeof getActiveEventPreset === 'function') ? getActiveEventPreset() : null;
  if (activePreset) {
    const event = String(config.eventTitle || '').trim();
    if (event && !/^encantar$/i.test(event)) return event;
    if (activePreset.name && !/^encantar$/i.test(activePreset.name)) return activePreset.name;
  }
  const event = String(config.eventTitle || '').trim();
  if (event && !/^encantar$/i.test(event) && event !== 'Memory Tab') {
    const isPresetName = Array.isArray(config.eventPresets) && config.eventPresets.some(p => p && p.name === event);
    if (!isPresetName) return event;
  }
  return 'Memory Tab';
}

function mtStudioHandle(prefixAt) {
  const raw = mtStudioBrand().toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'memory.tab';
  return (prefixAt ? '@' : '') + raw;
}

function applyMtBrandToWord(val) {
  const brand = mtStudioBrand();
  if (!val || brand === 'Memory Tab') return val;
  const compact = brand.replace(/\s+/g, '') || 'MemoryTab';
  const tag = '#' + (brand.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'memorytab');
  return String(val)
    .replace(/MEMORY TAB/g, brand.toUpperCase())
    .replace(/Memory Tab/g, brand)
    .replace(/MemoryTab/g, compact)
    .replace(/MEMORY\nTAB/g, brand.toUpperCase().replace(/\s+/g, '\n'))
    .replace(/@memory\.tab/gi, mtStudioHandle(true))
    .replace(/memory\.tab/gi, mtStudioHandle(false))
    .replace(/#memorytab/gi, tag);
}

function word4r(key, fallback) {
  const words = (typeof config !== 'undefined' && config.template4RWords) ? config.template4RWords : {};
  const hasSaved = Object.prototype.hasOwnProperty.call(words, key);
  const raw = hasSaved ? words[key] : fallback;
  const def = Object.prototype.hasOwnProperty.call(DEFAULT_4R_WORDS, key) ? DEFAULT_4R_WORDS[key] : null;
  if (def !== null && raw === def) {
    return applyMtBrandToWord(raw);
  }
  return raw;
}

let config = {
  // First-run experience + white-label identity
  setupComplete: false,      // false until the setup wizard is finished or skipped
  studioName: "",            // buyer/studio brand shown in admin and as a small guest credit
  eventTitle: "Memory Tab",
  headerTitle: "Memory Tab",
  ctaText: "BEGIN SESSION",
  ctaStyle: "pill",
  ctaAnim: "none",
  startLayout: "classic",   // "classic" | "editorial" | "strip" | "editorial-reveal" | "photo-strip-unfold" | "colorful-shape-play" (Admin > Start Screen Layout)
  layoutPickerStyle: "grid", // "grid" | "stage" | "spotlight" (Admin > Guest Layout Picker Style)
  layoutArrowStyle: "pill",  // "pill" | "rail" | "circle" (Admin > Layout Navigation Arrows)
  ctaFont: "",     // "" = the style's own font
  ctaColor: "",    // "" = follow the theme color
  receiptHeaderTitle: "Memory Tab",
  receiptHeaderSub: "RECEIPT MEMORY #001",
  receiptFooterText: "Thank you for visiting! Keep this memory forever.",
  themePreset: "editorial_luxury",
  themeSettings: {
    presetId: "editorial_luxury",
    colorMode: "light",
    customAccent: "",
    customBg: "",
    customSidebar: "",
    fontCombo: "preset",
    buttonStyle: "solid",
    radiusStyle: "subtle",
    iconStyle: "default",
    density: "comfortable",
    motion: "smooth"
  },
  customThemes: [],
  celebrationName: "",
  celebrationAge: "",
  startIllustrationData: "",
  startPhotoData: "",
  startBgLandscape: "",
  startBgPortrait: "",
  frameOverride: "auto",
  countdown: 5,
  countdown4r: 5,            // shutter countdown seconds for 4R colour photos (0..15)
  countdownReceipt: 5,       // shutter countdown seconds for thermal receipt strips (0..15)
  cameraZoom: 1.5,           // 1 = full wide view; higher crops into the middle (the iPad front camera is ultra-wide)
  cameraRotation: "auto",    // auto | 0 | 90 | -90 | 180 — corrects iPadOS 26 sideways camera bug
  cameraFacing: "user",      // user (front) | environment (rear)
  cameraSource: "builtin",   // builtin | dslr_mirrorless | uvc_webcam | hdmi_capture
  externalCameraId: "",      // saved WebRTC deviceId or native diagnostic ID
  externalCameraName: "",    // saved friendly name for label matching
  dslrAdapter: "canon_ccapi", // canon_ccapi | sony_remote | nikon_ptp | ptp_usb
  dslrEndpointUrl: "",       // e.g., http://192.168.1.2:8080 (Canon CCAPI)
  ccapiSimulatorEnabled: false, // DEV-ONLY: disabled by default in production; never intercepts real camera requests
  ccapiSimulatorFailureMode: "none", // none | camera_unavailable | connection_timeout | shutter_failure | transfer_failure | invalid_image | disconnect_during_capture
  externalCameraMirror: false, // external cameras default to unmirrored
  hdmiPairDslrShutter: false, // optional: pair HDMI preview with CCAPI original shutter
  photoFilter: "none",       // none | warm | cool | mono | vintage
  idleResetSeconds: 40,      // return to start after this long with no touch (0 = off); paused during shoots and prints
  qrReturnSeconds: 60,       // auto-return from QR screen after this many seconds (0 = stay until Done)
  uiLanguage: "en",          // en | fil
  paperWidth: 576,
  paperHeight: 1100,   // every print is exactly this tall (same size for all layouts)

  // print quality (thermal printer)
  printBrightness: 14,       // -60 .. +60 (positive lifts shadows on thermal paper)
  printContrast: 115,        // percent, 100 = unchanged
  printDither: "atkinson",   // floyd | atkinson | ordered | threshold
  printSharpen: false,
  galleryUrl: "",            // buyer's upload/gallery link (Apps Script Web app URL or own endpoint)
  digitalCopyEnabled: false, // QR digital copies only work once a link is configured
  printerName: "",           // remembered after the first pairing

  // output format: thermal receipt (1-bit) or full-colour 4 x 6 inch photo
  printMode: "thermal",      // thermal | photo4r
  enableColorPhoto: true,    // guest can choose the 4R colour print
  enableReceiptStrip: true,  // guest can choose the thermal receipt strip
  photo4rStyle: "d",         // gallery template id (A–S plus the ticket-strip ids)
  photo4rUseTheme: true,     // follow the kiosk theme colours
  photo4rAccent: "#0d0c0b",  // used when photo4rUseTheme is false
  photo4rPaper: "#fffdf6",
  photoPrinterProfile: "canon_selphy", // canon_selphy | epson_l8050
  canonSafeMarginPct: 3.7,   // % white guard at 6-in tear-off ends so Canon SELPHY fills full 4x6 without tab overlap
  canonSafeFitV2: true,      // calibrated 3.7% tear-off fit with full 4-in edge bleed
  epsonBorderMarginPct: 0,   // % margin for Epson L8050 (0 = true borderless 4x6 edge-to-edge)

  // payment & voucher gate (before photo capture)
  paymentEnabled: false,
  paymentPricePhoto4r: 150,
  paymentPriceReceipt: 80,
  paymentQrphEnabled: true,
  paymentVoucherEnabled: true,
  paymentGatewayMode: "auto",      // auto | notify | static
  paymentAccountProvider: "GCash", // GCash | Maya | BPI | BDO | UnionBank | ...
  paymentAccountName: "",
  paymentAccountNumber: "",
  paymentNote: "Scan with GCash, Maya, or any QRPh bank app to pay.",
  paymentStaticQrData: "",

  // smart event branding (logo crest/corner seal + optional non-redundant tagline)
  brandEnabled: false,
  brandLogoScale: 100,   // logo size on prints, % of the default size (100 = normal, 200 = double)
  brandLogoPlacement: "auto", // auto | crest | corner | bottom
  printEventName: "",
  printEventDate: "",
  printMessage: "",
  printLogoData: "",

  // words baked into the 4R layouts (separate from the guest-editable headline/date/note)
  template4RWords: Object.assign({}, DEFAULT_4R_WORDS),

  // admin-uploaded artwork behind or on top of each 4R template, keyed by template id
  layoutDesigns4R: {},

  // built-in 4R background presets, solid colors & layering ('backdrop' | 'overlay'), keyed by template id
  layoutDesignSettings4R: {},

  // admin-created custom 4R layouts (photo slots, text layers, stickers)
  customLayouts4R: [],

  // admin-created custom 80mm thermal receipt layouts (576x1100)
  customReceiptLayouts: [],

  // uploaded transparent PNG stickers used inside custom layouts, keyed by sticker id
  customStickerImages4R: {},

  // uploaded standalone images & brand kit assets used in Layout Studio, keyed by asset id
  customLayoutAssets: {},

  // uploaded custom TTF/OTF/WOFF2 fonts: [{ id, label, family, format, dataUrl }]
  customFonts4R: [],

  // Studio Brand Kit: reusable logos, colors, decorative assets, default texts
  brandKit: {
    logos: [],
    colors: ['#28231F', '#F5F2EB', '#EAE5DA', '#C2A676', '#544F49', '#FFFFFF'],
    assets: [],
    defaultText: '',
    defaultFooter: 'Keep this memory forever.'
  },

  // Layout Studio autosave draft & version history snapshots
  layoutBuilderDrafts: {
    autosave: null,
    versions: {}
  },

  // audio & video guestbook (post-print and standalone access on Style Selection)
  guestbookEnabled: true,
  guestbookMode: "both",                // "both" | "video" | "audio" (kept synced with independent flags)
  guestbookAudioEnabled: true,          // independent Audio Guestbook toggle
  guestbookVideoEnabled: true,          // independent Video Guestbook toggle
  guestbookStandaloneEnabled: true,     // show Audio/Video Guestbook cards on Style Selection screen
  guestbookShowOnWelcome: true,         // legacy alias kept for saved config compatibility (never rendered on Welcome screen)
  guestbookAnimationsEnabled: true,     // enable subtle Guestbook animations
  guestbookAnimationStyle: "editorial-luxury", // "editorial-luxury" | "modern-minimal" | "playful"
  guestbookAnimationSpeed: "normal",    // "slow" | "normal"
  guestbookMaxSeconds: 30,              // max recording duration per greeting (seconds)
  guestbookPromptTitle: "",             // optional custom heading; blank uses event title
  guestbookPromptSub: "",               // optional custom subtitle
  guestbookDefaultSettings: null,       // saved Appearance defaults restored when events end

  // package limits + paper
  maxCopies: 5,              // copies one guest can print
  printLimit: 0,             // total prints for the event, 0 = unlimited
  rollLengthM: 30,           // length of the paper roll in metres (printed on the roll's packaging)
  lowPaperPercent: 15,
  adminPass: "admin",
  customFont: "Playfair Display",
  customHeaderSize: 32,
  customFooterSize: 14,
  enabledLayouts: {
    receipt: true,
    scrapbook: true,
    film: true,
    stamps: true,
    ticket: true,
    comic: true,
    news: true,
    classic: true,
    grid: true,
    memory: true,
    cashreceipt: true,
    admitone: true,
    oneway: true,
    digicam: true,
    wanted: true,
    frontpage: true,
    boarding: true,
    polaroid: true,
    postcard: true,
    magazine: true,
    heart: true,
    arcade: true,
    diary: true,
    insta: true,
    spotify: true,
    mixtape: true,
    y2k: true,
    photocard: true,
    korean_editorial: true,
    minimal_romance: true,
    film_archive: true,
    vintage_memories: true,
    modern_wedding: true,
    birthday_diary: true,
    black_label: true,
    summer_journal: true,
    photo_diary: true,
    memory_archive: true,
    soft_pastel: true,
    signature_collection: true
  },
  // 4R colour gallery templates shown to guests (ids from PHOTO4R_TEMPLATES)
  enabled4RTemplates: {
    a: true, b: true, c: true, d: true, e: true, f: true,
    g: true, h: true, i: true, j: true, k: true,
    cinema: true, movie: true, daypass: true, pixelbooth: true,
    boarding: true, playlist: true, news: true, catchyours: true,
    tinyarchive: true, breakingnews: true, friendster: true,
    boothycall: true, pictopia: true, certificate: true,
    receiptcut: true, lovestory: true, leopard: true,
    filmnegative: true, viewfinder: true, dodonot: true,
    dailyreport: true, breakingedition: true, martreceipt: true,
    instacollage: true, caramelcinema: true, glassplayer: true,
    calendar2027: true, lyfereceipt: true, flightpass: true, memorygram: true
  },
  // Custom display order of 4R layout IDs (empty = built-in order + custom layouts)
  order4RTemplates: [],
  // Custom display order of Receipt layout IDs (empty = built-in order + custom layouts)
  orderReceiptLayouts: [],
  // Default guest visibility & preselected layouts when NO Event Preset is active
  // Maps store explicit overrides ({ [id]: false } hides from guests; missing/true = visible)
  guestDefaultVisible4R: {},
  guestDefaultVisibleReceipt: {},
  guestDefault4RLayoutId: "",
  guestDefaultReceiptLayoutId: "",
  guestLayoutPrefsMigrated: false,

  // Event Design Preset Manager (persisted across restarts; separate per event)
  eventPresets: [],
  eventCustomLayouts: {},
  activeEventPresetId: "",
  previousActiveEventSnapshot: null,
  eventGuestMode: "select", // "select" (Guest Selection) | "locked" (Admin Locked)
  enabledFormats: {
    "4x6": true,
    "4x6l": true,
    "2x6": true,
    "receipt": true
  },
  enabledPhotoCounts: {
    "1": true,
    "2": true,
    "3": true,
    "4": true
  },
  enabledCollections: {
    sage_botanical: true,
    soft_picnic: true,
    editorial_bw: true,
    seoul_four_cut: true,
    champagne_wedding: true,
    film_35mm: true,
    existing: true
  },
  eventDefaultReceiptLayout: "receipt",
  eventDefaultFormat: "auto", // "auto" | "4x6" | "4x6l" | "2x6" | "receipt"
  eventDefaultPhotoCount: 0,  // 0 = any
  eventCollectionBg4R: "",    // "" | "sage-botanical" | "soft-picnic" | "editorial-bw" (non-destructive fallback)
  boothAcceptingGuests: true, // false when owner completes/closes active event until restarted
  boothClosedEventName: "",

  // Capture Sound & Voice Countdown System (Admin -> Appearance Settings defaults)
  captureSound: {
    profile: "classic-dslr",      // "classic-dslr" | "vintage-film" | "korean-booth" | "soft-click" | "fun-party" | "voice-countdown" | "silent"
    shutterSound: "classic-dslr", // "classic-dslr" | "vintage-film" | "korean-booth" | "soft-click" | "fun-party"
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false,
    voiceGender: "female",        // "female" | "male"
    voiceLanguage: "en",          // "en" | "fil"
    voiceFinalAnnouncement: "say-cheese", // "say-cheese" | "smile" | "ngiti" | "none"
    voiceSmileEnabled: true,
    voiceVolume: 80,              // 0..100 (independent human voice volume)
    volume: 80                    // 0..100 (shutter / countdown beep volume)
  }
};

const THEMES = {
  /* ---- Signature Studio Presets ---- */
  editorial_luxury: { label: "Editorial Luxury (Warm Ivory & Charcoal)", group: "Studio Presets", bg: "#F5F2EB", card: "#FFFFFF", panel: "#EAE5DA", accent: "#28231F", alt: "#C2A676", text: "#28231F", muted: "#8C8275", border: "#D8D1C5", inputBg: "#FDFCFA", inputText: "#28231F", onAccent: "#F5F2EB", glow: "rgba(40,35,31,0.10)" },
  seoul_minimal:    { label: "Seoul Minimal (Clean White & Warm Gray)", group: "Studio Presets", bg: "#FAFAFA", card: "#FFFFFF", panel: "#F1F0EC", accent: "#262523", alt: "#7A766E", text: "#1C1B19", muted: "#86827B", border: "#E2E0DA", inputBg: "#FFFFFF", inputText: "#1C1B19", onAccent: "#FAFAFA", glow: "rgba(38,37,35,0.08)" },
  midnight_studio:  { label: "Midnight Studio (Dark Charcoal & Silver)", group: "Studio Presets", bg: "#121214", card: "#1B1B1E", panel: "#232328", accent: "#D4D4DC", alt: "#7C7D8A", text: "#F2F2F5", muted: "#8E8E99", border: "#2E2E36", inputBg: "#161619", inputText: "#F2F2F5", onAccent: "#121214", glow: "rgba(212,212,220,0.16)" },
  soft_studio:      { label: "Soft Studio (Muted Blush, Cream & Lavender)", group: "Studio Presets", bg: "#F8F2F3", card: "#FFFCFC", panel: "#EDE4EE", accent: "#6B5577", alt: "#C48F9B", text: "#342936", muted: "#917E94", border: "#E2D5E3", inputBg: "#FFFDFE", inputText: "#342936", onAccent: "#FFFDFD", glow: "rgba(107,85,119,0.14)" },
  swiss_modern:     { label: "Swiss Modern (Structured Grid & Bold Type)", group: "Studio Presets", bg: "#F3F3F1", card: "#FFFFFF", panel: "#E6E6E2", accent: "#0A0A0A", alt: "#D62828", text: "#0A0A0A", muted: "#6E6E6E", border: "#BFC0BA", inputBg: "#FFFFFF", inputText: "#0A0A0A", onAccent: "#FFFFFF", glow: "rgba(10,10,10,0.12)" },
  analog_archive:   { label: "Analog Archive (Warm Brown & Vintage Cream)", group: "Studio Presets", bg: "#F4ECE0", card: "#FCF8F0", panel: "#E6D7C1", accent: "#6E472B", alt: "#B8864D", text: "#3A291C", muted: "#8F755F", border: "#D7C4AA", inputBg: "#FDFBF6", inputText: "#3A291C", onAccent: "#FCF8F0", glow: "rgba(110,71,43,0.14)" },
  monochrome:       { label: "Monochrome (Black, White & Grayscale)", group: "Studio Presets", bg: "#F2F2F2", card: "#FFFFFF", panel: "#E5E5E5", accent: "#111111", alt: "#555555", text: "#111111", muted: "#737373", border: "#CCCCCC", inputBg: "#FFFFFF", inputText: "#111111", onAccent: "#FFFFFF", glow: "rgba(17,17,17,0.10)" },
  botanical:        { label: "Botanical (Sage Green, Olive & Cream)", group: "Studio Presets", bg: "#F3F1E8", card: "#FCFBF7", panel: "#E1E7DB", accent: "#3B523F", alt: "#7A946E", text: "#243126", muted: "#778878", border: "#CDD6C7", inputBg: "#FAF9F4", inputText: "#243126", onAccent: "#FCFBF7", glow: "rgba(59,82,63,0.14)" },

  /* ---- Kiosk (Legacy Compatible) ---- */
  memorytab:    { label: "Memory Tab Classic (Warm Ivory)", group: "Kiosk", bg: "#F5F2EB", card: "#FFFFFF", panel: "#EAE5DA", accent: "#28231F", alt: "#33312E", text: "#28231F", muted: "#8C8275", border: "#D8D1C5", inputBg: "#FDFCFA", inputText: "#28231F", onAccent: "#F5F2EB", glow: "rgba(40,35,31,0.08)", bgImage: "" },
  doodle:       { label: "Doodle Kiosk (Light + Red)", group: "Kiosk", bg: "#f3f6ff", card: "#ffffff", panel: "#eef1ff", accent: "#e8341c", alt: "#ff7a59", text: "#1d1b3a", muted: "#6b6f99", border: "#d8def5", inputBg: "#f5f7ff", inputText: "#1d1b3a", onAccent: "#ffffff", glow: "rgba(232,52,28,0.16)" },

  /* ---- Aesthetic ---- */
  sakura:       { label: "Soft Sakura", group: "Aesthetic", bg: "#fff1f5", card: "#ffffff", panel: "#ffe6ee", accent: "#e0658f", alt: "#f6a5c0", text: "#5a2a3c", muted: "#a87489", border: "#f6d3df", inputBg: "#fff7fa", inputText: "#5a2a3c", onAccent: "#ffffff", glow: "rgba(224,101,143,0.18)", bgImage: "linear-gradient(160deg, #fff1f5 0%, #ffe2ec 55%, #fdeeff 100%)" },
  cottonCandy:  { label: "Cotton Candy", group: "Aesthetic", bg: "#fdf1fb", card: "#ffffff", panel: "#f6e6fb", accent: "#f0589f", alt: "#6fc2ff", text: "#4a2a55", muted: "#8f72a0", border: "#efd3f4", inputBg: "#fff7fd", inputText: "#4a2a55", onAccent: "#ffffff", glow: "rgba(240,88,159,0.18)", bgImage: "linear-gradient(135deg, #ffe3f4 0%, #e6f2ff 100%)" },
  lavender:     { label: "Lavender Dream", group: "Aesthetic", bg: "#f5f1ff", card: "#ffffff", panel: "#ece6ff", accent: "#7f62d9", alt: "#b7a2f2", text: "#2e2552", muted: "#7d73a6", border: "#dcd2fb", inputBg: "#f8f5ff", inputText: "#2e2552", onAccent: "#ffffff", glow: "rgba(127,98,217,0.18)", bgImage: "linear-gradient(160deg, #f5f1ff 0%, #e7deff 55%, #fdeaf6 100%)" },
  matcha:       { label: "Matcha Latte", group: "Aesthetic", bg: "#f3f6ee", card: "#ffffff", panel: "#e6eedb", accent: "#5f8a52", alt: "#9dc18c", text: "#2a3a26", muted: "#6f8567", border: "#d5e3c8", inputBg: "#f8faf4", inputText: "#2a3a26", onAccent: "#ffffff", glow: "rgba(95,138,82,0.18)", bgImage: "linear-gradient(160deg, #f3f6ee 0%, #e2ecd5 60%, #f8f4e6 100%)" },
  peach:        { label: "Peach Cream", group: "Aesthetic", bg: "#fff5ec", card: "#ffffff", panel: "#ffe8d6", accent: "#e57b4f", alt: "#f6ae85", text: "#4a2e22", muted: "#9a7461", border: "#f8d9c3", inputBg: "#fffaf5", inputText: "#4a2e22", onAccent: "#ffffff", glow: "rgba(229,123,79,0.18)", bgImage: "linear-gradient(160deg, #fff5ec 0%, #ffe4d0 55%, #fff0f3 100%)" },
  ocean:        { label: "Ocean Breeze", group: "Aesthetic", bg: "#eef8fc", card: "#ffffff", panel: "#dcf0f8", accent: "#2f93bd", alt: "#7bc6e4", text: "#173a4b", muted: "#5f8797", border: "#c6e3ef", inputBg: "#f5fbfe", inputText: "#173a4b", onAccent: "#ffffff", glow: "rgba(47,147,189,0.18)", bgImage: "linear-gradient(160deg, #eef8fc 0%, #d8eef8 55%, #eef2ff 100%)" },
  vintage:      { label: "Vintage Film", group: "Aesthetic", bg: "#f5edda", card: "#fffaf0", panel: "#eadcbc", accent: "#a4552b", alt: "#d08c4f", text: "#3b2a1a", muted: "#8a7557", border: "#dcc9a0", inputBg: "#fbf5e6", inputText: "#3b2a1a", onAccent: "#ffffff", glow: "rgba(164,85,43,0.18)", bgImage: "linear-gradient(160deg, #f7f0de 0%, #ecdcbc 100%)" },
  moonlight:    { label: "Moonlit Glow (Dark)", group: "Aesthetic", bg: "#14142b", card: "#1e1e3f", panel: "#272750", accent: "#ff7ac6", alt: "#8a8cff", text: "#f2f0ff", muted: "#a9a6d8", border: "#37376b", inputBg: "#2a2a55", inputText: "#ffffff", onAccent: "#1a1030", glow: "rgba(255,122,198,0.25)", bgImage: "radial-gradient(circle at 20% 10%, #2c2660 0%, #14142b 55%, #0d0d1f 100%)" },

  /* ---- Minimalist ---- */
  minimalWhite: { label: "Minimal White", group: "Minimalist", bg: "#ffffff", card: "#ffffff", panel: "#f4f4f5", accent: "#111111", alt: "#52525b", text: "#111111", muted: "#71717a", border: "#e4e4e7", inputBg: "#fafafa", inputText: "#111111", onAccent: "#ffffff", glow: "rgba(0,0,0,0.06)" },
  minimalSand:  { label: "Minimal Sand", group: "Minimalist", bg: "#f6f2ea", card: "#fcfaf6", panel: "#ece6d9", accent: "#2f2a24", alt: "#8a7f6e", text: "#2f2a24", muted: "#857b6b", border: "#ddd5c4", inputBg: "#faf7f1", inputText: "#2f2a24", onAccent: "#ffffff", glow: "rgba(47,42,36,0.07)" },
  minimalSage:  { label: "Minimal Sage", group: "Minimalist", bg: "#eef1ec", card: "#f9faf8", panel: "#e0e6dc", accent: "#3f4f3a", alt: "#7d8f76", text: "#26302a", muted: "#6a7566", border: "#d2dacd", inputBg: "#f6f8f5", inputText: "#26302a", onAccent: "#ffffff", glow: "rgba(63,79,58,0.08)" },
  minimalBlack: { label: "Minimal Black", group: "Minimalist", bg: "#0a0a0a", card: "#141414", panel: "#1c1c1c", accent: "#ffffff", alt: "#a1a1aa", text: "#fafafa", muted: "#8a8a8f", border: "#2a2a2a", inputBg: "#1f1f1f", inputText: "#ffffff", onAccent: "#0a0a0a", glow: "rgba(255,255,255,0.06)" },
  minimal:      { label: "Clean Light Minimal (Blue)", group: "Minimalist", bg: "#f1f5f9", card: "#ffffff", panel: "#e2e8f0", accent: "#0284c7", alt: "#0ea5e9", text: "#0f172a", muted: "#475569", border: "#cbd5e1", inputBg: "#ffffff", inputText: "#0f172a" },

  /* ---- Classic ---- */
  summerEnergy: { label: "Summer Energy (Pastel Palette)", group: "Classic", bg: "#F2F1ED", card: "#F7DDE8", panel: "#FFCCE1", accent: "#7ca596", alt: "#81a4cd", text: "#2c3e50", muted: "#556b2f", border: "#CDE5D9", inputBg: "#F2EBCC", inputText: "#2c3e50" },
  cyber:        { label: "Cyber Dark (Neon Cyan)", group: "Classic", bg: "#090a0f", card: "#12151e", panel: "#1a1f2c", accent: "#00f2fe", alt: "#4facfe", text: "#f1f5f9", muted: "#94a3b8", border: "#2d3748", inputBg: "#212635", inputText: "#ffffff" },
  midnight:     { label: "Midnight Purple", group: "Classic", bg: "#0b0914", card: "#161225", panel: "#211a38", accent: "#d946ef", alt: "#a855f7", text: "#f8fafc", muted: "#a1a1aa", border: "#3f2d54", inputBg: "#2d2447", inputText: "#ffffff" },
  rose:         { label: "Soft Rose / Wedding", group: "Classic", bg: "#14090d", card: "#221218", panel: "#301a23", accent: "#fb7185", alt: "#f43f5e", text: "#fff1f2", muted: "#fda4af", border: "#4c2431", inputBg: "#3d222e", inputText: "#ffffff" },
  retro:        { label: "Retro Arcade Amber", group: "Classic", bg: "#120e06", card: "#1d170c", panel: "#2b2112", accent: "#fbbf24", alt: "#f59e0b", text: "#fef3c7", muted: "#d97706", border: "#453416", inputBg: "#382b18", inputText: "#ffffff" },

  /* ---- Welcome & Party Themes ---- */
  pastel_wonderland:  { label: "Pastel Wonderland", group: "Welcome & Party", bg: "#FBF5FF", card: "#FFFFFF", panel: "#F3E8FF", accent: "#B85CE6", alt: "#FF8FAB", text: "#3B2854", muted: "#7C6799", border: "#E6D4FA", inputBg: "#FDFBFF", inputText: "#3B2854", onAccent: "#FFFFFF", glow: "rgba(184,92,230,0.18)", bgImage: "radial-gradient(circle at 15% 12%, #FFE5F1 0%, transparent 45%), radial-gradient(circle at 86% 18%, #E0F2FE 0%, transparent 45%), linear-gradient(155deg, #FBF5FF 0%, #FFF2F8 52%, #EEF7FF 100%)" },
  cartoon_doodle:     { label: "Cartoon Doodle", group: "Welcome & Party", bg: "#FFFDF5", card: "#FFFFFF", panel: "#FEF3C7", accent: "#CF2B15", alt: "#2563EB", text: "#1E1B18", muted: "#6B655D", border: "#28231F", inputBg: "#FFFDF9", inputText: "#1E1B18", onAccent: "#FFFFFF", glow: "rgba(207,43,21,0.18)", bgImage: "radial-gradient(#E5DEC9 1.3px, transparent 1.3px)", bgSize: "22px 22px" },
  kawaii_party:       { label: "Kawaii Party", group: "Welcome & Party", bg: "#FFF2F7", card: "#FFFFFF", panel: "#FFE0EC", accent: "#E6407E", alt: "#4CC3AE", text: "#4A2033", muted: "#936377", border: "#F7C5D8", inputBg: "#FFF9FB", inputText: "#4A2033", onAccent: "#FFFFFF", glow: "rgba(230,64,126,0.20)", bgImage: "radial-gradient(circle at 85% 12%, #D7F7EE 0%, transparent 40%), linear-gradient(155deg, #FFF2F7 0%, #FFE4F0 58%, #F2FCFA 100%)" },
  little_adventure:   { label: "Little Adventure", group: "Welcome & Party", bg: "#F4F8F2", card: "#FFFFFF", panel: "#E4EFE2", accent: "#2A7255", alt: "#E08D35", text: "#1F3329", muted: "#5E7568", border: "#C8DBC7", inputBg: "#FAFDF9", inputText: "#1F3329", onAccent: "#FFFFFF", glow: "rgba(42,114,85,0.16)", bgImage: "radial-gradient(circle at 12% 14%, #E3F2FD 0%, transparent 45%), linear-gradient(160deg, #F4F8F2 0%, #EDF4EC 55%, #FDF6E8 100%)" },
  storybook:          { label: "Storybook", group: "Welcome & Party", bg: "#FBF5E9", card: "#FFFDF8", panel: "#F1E6D2", accent: "#35665B", alt: "#C97A3E", text: "#2D241C", muted: "#756555", border: "#DFCEB4", inputBg: "#FFFDF9", inputText: "#2D241C", onAccent: "#FFFDF8", glow: "rgba(53,102,91,0.16)", bgImage: "linear-gradient(160deg, #FBF5E9 0%, #F4EBD7 55%, #EFE4CE 100%)" },
  retro_cartoon:      { label: "Retro Cartoon", group: "Welcome & Party", bg: "#FDF3DB", card: "#FFFBF0", panel: "#F9E2B6", accent: "#BF3718", alt: "#234078", text: "#231E18", muted: "#706251", border: "#2B241D", inputBg: "#FFFDF6", inputText: "#231E18", onAccent: "#FFFBF0", glow: "rgba(191,55,24,0.18)", bgImage: "radial-gradient(rgba(191,55,24,0.08) 1.5px, transparent 1.5px)", bgSize: "18px 18px" },
  princess_fairytale: { label: "Princess & Fairytale", group: "Welcome & Party", bg: "#FDF3F7", card: "#FFFDFD", panel: "#F8E1EB", accent: "#9D3B6C", alt: "#C99A49", text: "#3E1F31", muted: "#855E74", border: "#E9C7D8", inputBg: "#FFFAFC", inputText: "#3E1F31", onAccent: "#FFFFFF", glow: "rgba(157,59,108,0.18)", bgImage: "radial-gradient(circle at 20% 10%, #FFF7DC 0%, transparent 45%), linear-gradient(155deg, #FDF3F7 0%, #FBE6EF 55%, #F8ECF7 100%)" },
  dinosaur_party:     { label: "Dinosaur Party", group: "Welcome & Party", bg: "#F1F6EC", card: "#FCFDF9", panel: "#DFECDA", accent: "#346B40", alt: "#D66B2F", text: "#1F2E22", muted: "#5C705F", border: "#C4D8C1", inputBg: "#F9FCF6", inputText: "#1F2E22", onAccent: "#FFFFFF", glow: "rgba(52,107,64,0.18)", bgImage: "radial-gradient(circle at 88% 15%, #FDE8D4 0%, transparent 42%), linear-gradient(160deg, #F1F6EC 0%, #E6F0DF 55%, #F5F2E4 100%)" },
  space_explorer:     { label: "Space Explorer", group: "Welcome & Party", bg: "#0D1326", card: "#161E3A", panel: "#1F2A4D", accent: "#4CC9F0", alt: "#FFD166", text: "#F1F5FF", muted: "#9EADD4", border: "#2F3E6E", inputBg: "#121933", inputText: "#F1F5FF", onAccent: "#0B1120", glow: "rgba(76,201,240,0.22)", bgImage: "radial-gradient(circle at 18% 18%, rgba(124,77,255,0.26) 0%, transparent 45%), radial-gradient(circle at 84% 20%, rgba(76,201,240,0.18) 0%, transparent 42%), linear-gradient(160deg, #0D1326 0%, #111834 55%, #1A1438 100%)" },
  under_the_sea:      { label: "Under the Sea", group: "Welcome & Party", bg: "#ECF9FB", card: "#FFFFFF", panel: "#D7F1F5", accent: "#0F7487", alt: "#E66A5A", text: "#12343D", muted: "#517882", border: "#BCE2EA", inputBg: "#F6FCFD", inputText: "#12343D", onAccent: "#FFFFFF", glow: "rgba(15,116,135,0.18)", bgImage: "radial-gradient(circle at 16% 18%, #FFEAE5 0%, transparent 40%), linear-gradient(165deg, #ECF9FB 0%, #D9F2F7 55%, #E4F5EE 100%)" },
  safari_animals:     { label: "Safari Animals", group: "Welcome & Party", bg: "#FAF3E4", card: "#FFFDF7", panel: "#EFE2C8", accent: "#7B4E23", alt: "#4C7A47", text: "#2F2316", muted: "#75614C", border: "#D9C6A3", inputBg: "#FEFBF4", inputText: "#2F2316", onAccent: "#FFFDF7", glow: "rgba(123,78,35,0.16)", bgImage: "radial-gradient(circle at 84% 12%, #E5EFE0 0%, transparent 42%), linear-gradient(160deg, #FAF3E4 0%, #F2E6CE 58%, #EAEFD9 100%)" },
  rainbow_unicorn:    { label: "Rainbow & Unicorn", group: "Welcome & Party", bg: "#F9F4FF", card: "#FFFFFF", panel: "#F1E6FF", accent: "#7E3AF2", alt: "#EC4899", text: "#2E1C4A", muted: "#715B91", border: "#E1D0FA", inputBg: "#FCF9FF", inputText: "#2E1C4A", onAccent: "#FFFFFF", glow: "rgba(126,58,242,0.18)", bgImage: "linear-gradient(135deg, #FFE4F1 0%, #FFF7D6 34%, #E1FAEE 68%, #E6E8FF 100%)" }
};
