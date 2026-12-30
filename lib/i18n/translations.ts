export type Locale = 'pl' | 'en';

export interface Translations {
  meta: {
    title: string;
    badge: string;
    appName: string;
    subtitle: string;
  };
  language: {
    ariaLabel: string;
    pl: string;
    en: string;
  };
  common: {
    backToLobby: string;
    cancel: string;
    confirm: string;
    delete: string;
    deleting: string;
    edit: string;
    export: string;
    turn: string;
    act: string;
    chaos: string;
    gmName: string;
    playerLabel: string;
    hpShort: string;
    acShort: string;
    diePrefix: string;
    dcShort: string;
  };
  lobby: {
    createTitle: string;
    createSubtitle: string;
    createScenarioBtn: string;
    uploadJsonBtn: string;
    uploadingJson: string;
    loadingWorlds: string;
    noWorlds: string;
    worldChoiceAria: string;
    badgeBuiltin: string;
    badgeCustom: string;
    charactersCount: string;
    tilesCount: string;
    minisCount: string;
    useAsTemplate: string;
    confirmDelete: string;
    createRoomBtn: string;
    creatingRoom: string;
    roomReady: string;
    copyCode: string;
    copied: string;
    joinAsPlayer: string;
    openTableView: string;
    joinTitle: string;
    joinSubtitle: string;
    roomCodeLabel: string;
    roomCodePlaceholder: string;
    lookupBtn: string;
    lookingUp: string;
    tvConnectHint: string;
    joinEmptyHint: string;
    uploadedNotice: (title: string) => string;
    deletedNotice: string;
    savedEditNotice: (title: string) => string;
    savedCreateNotice: (title: string) => string;
    uploadNeedsFix: (err: string) => string;
    invalidCodeError: string;
  };
  joinForm: {
    selectCharacter: (title: string) => string;
    codePrefix: string;
    selectCharacterAria: string;
    playedBy: string;
    playerNameLabel: string;
    playerNamePlaceholder: string;
    submitDefault: string;
    joining: string;
    errorNoCharacter: string;
    errorNoName: string;
  };
  table: {
    connecting: (code: string) => string;
    notFoundTitle: string;
    notFoundFallback: string;
    headerEyebrow: string;
    live: string;
    polling: string;
    playerController: string;
    directorHeading: string;
    newTile: string;
    currentTile: string;
    noBoardChanges: string;
    spawnMinis: string;
    noNewMinis: string;
    removeMinis: string;
    noRemovedMinis: string;
    activeMinis: string;
    noActiveMinis: string;
    layoutHint: string;
    gmVoiceHeading: string;
    stopVoice: string;
    readAloud: string;
    gmThinking: string;
    requestedRollHeading: string;
    oraclePrefix: string;
    inspirationPrefix: string;
    recentLogHeading: string;
    roomCodeHeading: string;
    progressHeading: string;
    chaosFactorHeading: string;
    partyHeading: string;
    partyEmptyBefore: string;
    partyEmptyAfter: string;
    activeThreadsHeading: string;
    noThreads: string;
    summaryHeading: string;
    suggestionsHeading: string;
    ttsSuggestionsIntro: string;
    activeEnemiesHeading: string;
  };
  player: {
    connecting: (code: string) => string;
    notFoundTitle: string;
    notFoundFallback: string;
    joinRoomTitle: (code: string) => string;
    tableLink: string;
    hpAria: string;
    hpDecAria: string;
    hpIncAria: string;
    undoBtn: string;
    undoConfirm: string;
    undoing: string;
    gmAsksPrefix: string;
    waitingFirstScene: string;
    tablePrefix: string;
    gmThinking: string;
    stuckLockMsg: string;
    unlockRoomBtn: string;
    actionLabel: string;
    actionPlaceholder: string;
    diceAria: string;
    askOracleToggle: string;
    newSceneToggle: string;
    likelihoodAria: string;
    likelihoodUnlikely: string;
    likelihoodEven: string;
    likelihoodLikely: string;
    sendActionBtn: string;
    errorEmptyAction: string;
    errorInvalidDice: string;
    suggestionsLabel: string;
    suggestionsHide: string;
    suggestionsShow: string;
  };
  builder: {
    eyebrow: string;
    titleCreate: string;
    titleEdit: (name: string) => string;
    loadJson: string;
    downloadJson: string;
    closeAria: string;
    tabsAria: string;
    tabScene: string;
    tabCharacters: string;
    tabTiles: string;
    tabMinis: string;
    tabOracle: string;
    scenarioTitle: string;
    scenarioTitlePlaceholder: string;
    scenarioId: string;
    scenarioIdPlaceholder: string;
    chaosLabel: string;
    rulesLabel: string;
    narrationLabel: string;
    initialTileLabel: string;
    initialMinisLabel: string;
    noMinisHint: string;
    threadsLabel: string;
    threadsPlaceholder: string;
    charactersIntro: string;
    addCharacter: string;
    characterNum: (n: number) => string;
    charName: string;
    charArchetype: string;
    charMaxHp: string;
    charAc: string;
    charSkills: string;
    charSkillsPlaceholder: string;
    charId: string;
    charBio: string;
    tilesIntro: string;
    addTile: string;
    tileNum: (n: number) => string;
    tileName: string;
    tileId: string;
    tileDescription: string;
    minisIntro: string;
    addMini: string;
    miniName: string;
    miniId: string;
    miniRole: string;
    rolePlayer: string;
    roleNpc: string;
    roleEnemy: string;
    oracleIntro: string;
    restoreDefaults: string;
    oracleActions: string;
    oracleThemes: string;
    oracleFocus: string;
    fixErrorsHeading: string;
    saving: string;
    saveChanges: string;
    saveScenario: string;
    importedNotice: (fileName: string) => string;
    importParseError: string;
    exportError: string;
    builtinOverwriteError: string;
  };
  oracle: {
    exceptionalYes: string;
    yes: string;
    no: string;
    exceptionalNo: string;
    sceneNormal: string;
    sceneAltered: string;
    sceneInterrupt: string;
    defaultTarget: string;
    defaultSkill: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  pl: {
    meta: {
      title: 'Kroniki Stołu — Hybrydowy Mistrz Gry',
      badge: 'Hybrydowy Mistrz Gry · Silnik GM-less',
      appName: 'Kroniki Stołu',
      subtitle:
        'Prawdziwe kości, kafelki i figurki na stole — połączone z deterministyczną Wyrocznią losu i narratorem AI, który prowadzi całą drużynę.',
    },
    language: {
      ariaLabel: 'Wybierz język',
      pl: 'PL',
      en: 'EN',
    },
    common: {
      backToLobby: 'Wróć do lobby',
      cancel: 'Anuluj',
      confirm: 'Potwierdź',
      delete: 'Usuń',
      deleting: 'Usuwanie...',
      edit: 'Edytuj',
      export: 'Eksportuj',
      turn: 'Tura',
      act: 'Akt',
      chaos: 'Chaos',
      gmName: 'Mistrz Gry',
      playerLabel: 'Gracz',
      hpShort: 'PW',
      acShort: 'KP',
      diePrefix: 'k',
      dcShort: 'ST',
    },
    lobby: {
      createTitle: 'Stwórz nową grę',
      createSubtitle:
        'Wybierz gotowy scenariusz, stwórz własny w kreatorze albo wgraj plik JSON.',
      createScenarioBtn: 'Stwórz własny scenariusz',
      uploadJsonBtn: 'Wgraj plik .json',
      uploadingJson: 'Wgrywanie...',
      loadingWorlds: 'Wczytywanie kartridży światów...',
      noWorlds:
        'Brak dostępnych scenariuszy. Kliknij „Stwórz własny scenariusz” powyżej, aby dodać pierwszy świat.',
      worldChoiceAria: 'Wybór świata',
      badgeBuiltin: 'Domyślny',
      badgeCustom: 'Własny',
      charactersCount: 'postaci',
      tilesCount: 'kafelków',
      minisCount: 'figurek',
      useAsTemplate: 'Użyj jako szablon',
      confirmDelete: 'Potwierdź usunięcie',
      createRoomBtn: 'Utwórz pokój gry',
      creatingRoom: 'Tworzenie pokoju...',
      roomReady: 'Pokój gotowy',
      copyCode: 'Kopiuj kod',
      copied: 'Skopiowano',
      joinAsPlayer: 'Dołącz jako gracz',
      openTableView: 'Otwórz widok stołu / TV',
      joinTitle: 'Dołącz do gry',
      joinSubtitle:
        'Wpisz 6-znakowy kod pokoju, aby wybrać bohatera na telefonie lub otworzyć ekran wspólnego stołu.',
      roomCodeLabel: 'Kod pokoju',
      roomCodePlaceholder: 'NP. ABC123',
      lookupBtn: 'Wczytaj',
      lookingUp: 'Szukam...',
      tvConnectHint: 'Podłączasz ekran telewizora lub laptopa?',
      joinEmptyHint:
        'Po wpisaniu kodu zobaczysz gotowe karty postaci z aktywnego scenariusza. Wybierz bohatera, wpisz imię i przejdź do kontrolera gracza.',
      uploadedNotice: (title) => `Wgrano scenariusz „${title}”.`,
      deletedNotice: 'Usunięto własny scenariusz.',
      savedEditNotice: (title) => `Zapisano zmiany w scenariuszu „${title}”.`,
      savedCreateNotice: (title) => `Dodano nowy scenariusz „${title}”.`,
      uploadNeedsFix: (err) =>
        `${err} Otwarto plik w kreatorze, aby łatwo wprowadzić zmiany.`,
      invalidCodeError: 'Wpisz 6-znakowy kod pokoju.',
    },
    joinForm: {
      selectCharacter: (title) => `Wybierz postać (${title})`,
      codePrefix: 'Kod',
      selectCharacterAria: 'Wybór postaci',
      playedBy: 'Gra',
      playerNameLabel: 'Twoje imię gracza',
      playerNamePlaceholder: 'np. Kasia, Tomek...',
      submitDefault: 'Wejdź do gry',
      joining: 'Dołączanie...',
      errorNoCharacter: 'Wybierz postać przed dołączeniem.',
      errorNoName: 'Podaj swoje imię gracza.',
    },
    table: {
      connecting: (code) => `Łączenie z ekranem stołu ${code}...`,
      notFoundTitle: 'Nie znaleziono pokoju',
      notFoundFallback: 'Sprawdź kod pokoju i spróbuj ponownie.',
      headerEyebrow: 'Ekran Stołu · Hybrydowy Mistrz Gry',
      live: 'Na żywo',
      polling: 'Odświeżanie',
      playerController: 'Kontroler gracza',
      directorHeading: 'Reżyser Fizycznego Stołu',
      newTile: 'Nowy kafelek do ułożenia',
      currentTile: 'Aktualny kafelek',
      noBoardChanges: 'Bez zmian na planszy',
      spawnMinis: 'Postaw figurki',
      noNewMinis: 'Brak nowych figurek',
      removeMinis: 'Zdejmij ze stołu',
      noRemovedMinis: 'Brak figurek do zdjęcia',
      activeMinis: 'Aktualnie na planszy',
      noActiveMinis: 'Brak aktywnych figurek',
      layoutHint: 'Wskazówka rozstawienia',
      gmVoiceHeading: 'Głos Mistrza Gry',
      stopVoice: 'Zatrzymaj lektora',
      readAloud: 'Czytaj na głos',
      gmThinking: 'Mistrz Gry rozważa losy...',
      requestedRollHeading: 'Wymagany rzut fizyczną kością',
      oraclePrefix: 'Wyrocznia',
      inspirationPrefix: 'Inspiracja',
      recentLogHeading: 'Ostatnie wpisy w kronice',
      roomCodeHeading: 'Kod pokoju',
      progressHeading: 'Postęp',
      chaosFactorHeading: 'Współczynnik Chaosu',
      partyHeading: 'Drużyna',
      partyEmptyBefore: 'Gracze mogą dołączyć na telefonach, wpisując kod ',
      partyEmptyAfter: '.',
      activeThreadsHeading: 'Aktywne wątki',
      noThreads: 'Brak otwartych wątków.',
      summaryHeading: 'Podsumowanie przygody',
      suggestionsHeading: 'Podpowiedzi ruchów',
      ttsSuggestionsIntro: 'Co możecie teraz zrobić?',
      activeEnemiesHeading: 'Przeciwnicy w walce',
    },
    player: {
      connecting: (code) => `Łączenie z pokojem ${code}...`,
      notFoundTitle: 'Nie znaleziono pokoju',
      notFoundFallback: 'Sprawdź kod pokoju i spróbuj ponownie.',
      joinRoomTitle: (code) => `Dołącz do pokoju ${code}`,
      tableLink: 'Stół',
      hpAria: 'Punkty Wytrzymałości',
      hpDecAria: 'Zmniejsz PW o 1',
      hpIncAria: 'Zwiększ PW o 1',
      undoBtn: 'Cofnij turę',
      undoConfirm: 'Potwierdź',
      undoing: 'Cofam...',
      gmAsksPrefix: 'GM prosi: ',
      waitingFirstScene: 'Oczekiwanie na pierwszą scenę opowieści...',
      tablePrefix: 'Stół:',
      gmThinking: 'Mistrz Gry rozważa losy...',
      stuckLockMsg: 'Odpowiedź Mistrza Gry trwa zbyt długo.',
      unlockRoomBtn: 'Odblokuj pokój',
      actionLabel: 'Opisz swoją akcję',
      actionPlaceholder: 'Opisz swoją akcję...',
      diceAria: 'Wynik fizycznego rzutu k20 (1 do 20)',
      askOracleToggle: 'Zapytaj Wyrocznię (Tak/Nie)',
      newSceneToggle: 'Nowa scena',
      likelihoodAria: 'Prawdopodobieństwo Wyroczni',
      likelihoodUnlikely: 'Mało prawdopodobne',
      likelihoodEven: '50/50',
      likelihoodLikely: 'Prawdopodobne',
      sendActionBtn: 'Wyślij akcję',
      errorEmptyAction: 'Opisz akcję swojej postaci przed wysłaniem.',
      errorInvalidDice: 'Wynik rzutu k20 musi być liczbą całkowitą od 1 do 20.',
      suggestionsLabel: 'Podpowiedzi',
      suggestionsHide: 'Ukryj',
      suggestionsShow: 'Pokaż podpowiedzi',
    },
    builder: {
      eyebrow: 'Kreator scenariusza',
      titleCreate: 'Stwórz własny scenariusz',
      titleEdit: (name) => `Edycja: ${name}`,
      loadJson: 'Wczytaj .json',
      downloadJson: 'Pobierz .json',
      closeAria: 'Zamknij kreator',
      tabsAria: 'Sekcje scenariusza',
      tabScene: 'Świat i start',
      tabCharacters: 'Postacie',
      tabTiles: 'Kafelki',
      tabMinis: 'Figurki',
      tabOracle: 'Wyrocznia',
      scenarioTitle: 'Tytuł scenariusza',
      scenarioTitlePlaceholder: 'np. Tajemnica Starej Latarni',
      scenarioId: 'Identyfikator (ID)',
      scenarioIdPlaceholder: 'np. stara_latarnia',
      chaosLabel: 'Chaos (1–9)',
      rulesLabel: 'Zasady systemu i klimat (instrukcja dla AI Mistrza Gry)',
      narrationLabel:
        'Scena początkowa (tekst wyświetlany i czytany na start gry)',
      initialTileLabel: 'Startowy kafelek na stole',
      initialMinisLabel: 'Startowe figurki na planszy',
      noMinisHint: 'Dodaj figurki w zakładce „Figurki”.',
      threadsLabel: 'Początkowe wątki fabularne (jeden wątek w każdej linii)',
      threadsPlaceholder:
        'np. Zaginiony latarnik\nTajemniczy sygnał z morza',
      charactersIntro:
        'Postacie, które gracze mogą wybrać na swoich telefonach po dołączeniu do pokoju.',
      addCharacter: 'Dodaj postać',
      characterNum: (n) => `Postać #${n}`,
      charName: 'Imię postaci',
      charArchetype: 'Archetyp / Klasa',
      charMaxHp: 'Max HP',
      charAc: 'AC (Obrona)',
      charSkills: 'Umiejętności (oddzielone przecinkami)',
      charSkillsPlaceholder: 'np. Walka (+4), Skradanie (+3)',
      charId: 'ID postaci (techniczne)',
      charBio: 'Krótki opis (bio)',
      tilesIntro:
        'Fizyczne kafelki / kartki lokacji, które kładziecie na stole. AI GM będzie używał wyłącznie tych lokacji.',
      addTile: 'Dodaj kafelek',
      tileNum: (n) => `Kafelek #${n}`,
      tileName: 'Nazwa lokacji',
      tileId: 'ID kafelka',
      tileDescription: 'Opis klimatu lokacji',
      minisIntro:
        'Fizyczne figurki lub pionki dostępne na stole (bohaterowie, NPC i przeciwnicy).',
      addMini: 'Dodaj figurkę',
      miniName: 'Nazwa figurki',
      miniId: 'ID figurki',
      miniRole: 'Rola',
      rolePlayer: 'Gracz',
      roleNpc: 'NPC',
      roleEnemy: 'Wróg',
      oracleIntro:
        'Słowa-klucze losowane przez Wyrocznię przy zwrotach akcji (jedno hasło w każdej linii). Domyślne tabele są już gotowe do gry.',
      restoreDefaults: 'Przywróć domyślne',
      oracleActions: 'Akcje (czasowniki)',
      oracleThemes: 'Motywy (tematy)',
      oracleFocus: 'Fokus wydarzeń losowych',
      fixErrorsHeading: 'Popraw poniższe pola przed zapisaniem:',
      saving: 'Zapisywanie...',
      saveChanges: 'Zapisz zmiany',
      saveScenario: 'Zapisz scenariusz',
      importedNotice: (fileName) =>
        `Wczytano plik „${fileName}”. Możesz go jeszcze dostosować i kliknąć „Zapisz scenariusz”.`,
      importParseError:
        'Nie udało się odczytać pliku JSON. Sprawdź, czy plik ma poprawną składnię.',
      exportError: 'Nie udało się wyeksportować pliku JSON w tej przeglądarce.',
      builtinOverwriteError:
        'Nie można nadpisać domyślnego scenariusza. Zmień pole „Identyfikator (ID)”.',
    },
    oracle: {
      exceptionalYes: 'Wyjątkowe TAK',
      yes: 'TAK',
      no: 'NIE',
      exceptionalNo: 'Wyjątkowe NIE',
      sceneNormal: 'Scena normalna',
      sceneAltered: 'Scena zmieniona',
      sceneInterrupt: 'Przerwanie sceny',
      defaultTarget: 'Drużyna',
      defaultSkill: 'Test',
    },
  },
  en: {
    meta: {
      title: 'Tabletop Chronicles — Hybrid AI Game Master',
      badge: 'Hybrid Game Master · GM-less Engine',
      appName: 'Tabletop Chronicles',
      subtitle:
        'Real dice, tiles, and miniatures on your table — paired with a deterministic Fate Oracle and an AI narrator guiding the whole party.',
    },
    language: {
      ariaLabel: 'Choose language',
      pl: 'PL',
      en: 'EN',
    },
    common: {
      backToLobby: 'Back to lobby',
      cancel: 'Cancel',
      confirm: 'Confirm',
      delete: 'Delete',
      deleting: 'Deleting...',
      edit: 'Edit',
      export: 'Export',
      turn: 'Turn',
      act: 'Act',
      chaos: 'Chaos',
      gmName: 'Game Master',
      playerLabel: 'Player',
      hpShort: 'HP',
      acShort: 'AC',
      diePrefix: 'd',
      dcShort: 'DC',
    },
    lobby: {
      createTitle: 'Create a new game',
      createSubtitle:
        'Pick a ready-made scenario, build your own in the editor, or upload a JSON file.',
      createScenarioBtn: 'Create custom scenario',
      uploadJsonBtn: 'Upload .json',
      uploadingJson: 'Uploading...',
      loadingWorlds: 'Loading world cartridges...',
      noWorlds:
        'No scenarios available. Click "Create custom scenario" above to add your first world.',
      worldChoiceAria: 'Select a world',
      badgeBuiltin: 'Default',
      badgeCustom: 'Custom',
      charactersCount: 'characters',
      tilesCount: 'tiles',
      minisCount: 'minis',
      useAsTemplate: 'Use as template',
      confirmDelete: 'Confirm delete',
      createRoomBtn: 'Create game room',
      creatingRoom: 'Creating room...',
      roomReady: 'Room ready',
      copyCode: 'Copy code',
      copied: 'Copied',
      joinAsPlayer: 'Join as player',
      openTableView: 'Open Table / TV View',
      joinTitle: 'Join a game',
      joinSubtitle:
        'Enter a 6-character room code to choose your hero on a phone or open the shared table screen.',
      roomCodeLabel: 'Room code',
      roomCodePlaceholder: 'E.G. ABC123',
      lookupBtn: 'Load',
      lookingUp: 'Searching...',
      tvConnectHint: 'Setting up a TV or laptop screen?',
      joinEmptyHint:
        'After entering the code, you will see ready-to-play character cards from the active scenario. Pick a hero, enter your name, and jump into the player controller.',
      uploadedNotice: (title) => `Uploaded scenario "${title}".`,
      deletedNotice: 'Deleted custom scenario.',
      savedEditNotice: (title) => `Saved changes to "${title}".`,
      savedCreateNotice: (title) => `Added new scenario "${title}".`,
      uploadNeedsFix: (err) =>
        `${err} Opened in the editor so you can adjust it easily.`,
      invalidCodeError: 'Enter a 6-character room code.',
    },
    joinForm: {
      selectCharacter: (title) => `Choose character (${title})`,
      codePrefix: 'Code',
      selectCharacterAria: 'Character selection',
      playedBy: 'Played by',
      playerNameLabel: 'Your player name',
      playerNamePlaceholder: 'e.g. Alex, Sam...',
      submitDefault: 'Enter game',
      joining: 'Joining...',
      errorNoCharacter: 'Choose a character before joining.',
      errorNoName: 'Enter your player name.',
    },
    table: {
      connecting: (code) => `Connecting to table screen ${code}...`,
      notFoundTitle: 'Room not found',
      notFoundFallback: 'Check the room code and try again.',
      headerEyebrow: 'Table Screen · Hybrid Game Master',
      live: 'Live',
      polling: 'Syncing',
      playerController: 'Player controller',
      directorHeading: 'Physical Table Director',
      newTile: 'New tile to place',
      currentTile: 'Current tile',
      noBoardChanges: 'No board changes',
      spawnMinis: 'Place minis',
      noNewMinis: 'No new minis',
      removeMinis: 'Remove from table',
      noRemovedMinis: 'No minis to remove',
      activeMinis: 'Currently on board',
      noActiveMinis: 'No active minis',
      layoutHint: 'Layout hint',
      gmVoiceHeading: 'Game Master Voice',
      stopVoice: 'Stop voice',
      readAloud: 'Read aloud',
      gmThinking: 'The Game Master is weaving fate...',
      requestedRollHeading: 'Physical dice roll requested',
      oraclePrefix: 'Oracle',
      inspirationPrefix: 'Inspiration',
      recentLogHeading: 'Recent chronicle entries',
      roomCodeHeading: 'Room code',
      progressHeading: 'Progress',
      chaosFactorHeading: 'Chaos Factor',
      partyHeading: 'Party',
      partyEmptyBefore: 'Players can join on their phones using code ',
      partyEmptyAfter: '.',
      activeThreadsHeading: 'Active threads',
      noThreads: 'No open threads.',
      summaryHeading: 'Adventure summary',
      suggestionsHeading: 'Suggested next moves',
      ttsSuggestionsIntro: 'What could you do next?',
      activeEnemiesHeading: 'Enemies in combat',
    },
    player: {
      connecting: (code) => `Connecting to room ${code}...`,
      notFoundTitle: 'Room not found',
      notFoundFallback: 'Check the room code and try again.',
      joinRoomTitle: (code) => `Join room ${code}`,
      tableLink: 'Table',
      hpAria: 'Hit Points',
      hpDecAria: 'Decrease HP by 1',
      hpIncAria: 'Increase HP by 1',
      undoBtn: 'Undo turn',
      undoConfirm: 'Confirm',
      undoing: 'Undoing...',
      gmAsksPrefix: 'GM asks: ',
      waitingFirstScene: 'Waiting for the opening scene...',
      tablePrefix: 'Table:',
      gmThinking: 'The Game Master is weaving fate...',
      stuckLockMsg: 'The Game Master is taking too long to respond.',
      unlockRoomBtn: 'Unlock room',
      actionLabel: 'Describe your action',
      actionPlaceholder: 'Describe your action...',
      diceAria: 'Physical d20 roll result (1 to 20)',
      askOracleToggle: 'Ask Oracle (Yes/No)',
      newSceneToggle: 'New scene',
      likelihoodAria: 'Oracle likelihood',
      likelihoodUnlikely: 'Unlikely',
      likelihoodEven: '50/50',
      likelihoodLikely: 'Likely',
      sendActionBtn: 'Send action',
      errorEmptyAction: 'Describe your character action before sending.',
      errorInvalidDice: 'The d20 roll must be a whole number from 1 to 20.',
      suggestionsLabel: 'Suggestions',
      suggestionsHide: 'Hide',
      suggestionsShow: 'Show suggestions',
    },
    builder: {
      eyebrow: 'Scenario Creator',
      titleCreate: 'Create custom scenario',
      titleEdit: (name) => `Editing: ${name}`,
      loadJson: 'Load .json',
      downloadJson: 'Download .json',
      closeAria: 'Close editor',
      tabsAria: 'Scenario sections',
      tabScene: 'World & Start',
      tabCharacters: 'Characters',
      tabTiles: 'Tiles',
      tabMinis: 'Minis',
      tabOracle: 'Oracle',
      scenarioTitle: 'Scenario title',
      scenarioTitlePlaceholder: 'e.g. Mystery of the Old Lighthouse',
      scenarioId: 'Identifier (ID)',
      scenarioIdPlaceholder: 'e.g. old_lighthouse',
      chaosLabel: 'Chaos (1–9)',
      rulesLabel: 'System rules & tone (instructions for the AI Game Master)',
      narrationLabel: 'Opening scene (shown and read aloud at game start)',
      initialTileLabel: 'Starting tile on the table',
      initialMinisLabel: 'Starting minis on the board',
      noMinisHint: 'Add minis in the "Minis" tab.',
      threadsLabel: 'Starting story threads (one per line)',
      threadsPlaceholder:
        'e.g. The missing lighthouse keeper\nStrange signal from the sea',
      charactersIntro:
        'Characters players can choose on their phones after joining the room.',
      addCharacter: 'Add character',
      characterNum: (n) => `Character #${n}`,
      charName: 'Character name',
      charArchetype: 'Archetype / Class',
      charMaxHp: 'Max HP',
      charAc: 'AC (Defense)',
      charSkills: 'Skills (comma-separated)',
      charSkillsPlaceholder: 'e.g. Combat (+4), Stealth (+3)',
      charId: 'Character ID (technical)',
      charBio: 'Short bio',
      tilesIntro:
        'Physical location tiles placed on your table. The AI GM will only reference these tiles.',
      addTile: 'Add tile',
      tileNum: (n) => `Tile #${n}`,
      tileName: 'Location name',
      tileId: 'Tile ID',
      tileDescription: 'Location atmosphere & setup description',
      minisIntro:
        'Physical miniatures or tokens available at your table (heroes, NPCs, enemies).',
      addMini: 'Add mini',
      miniName: 'Mini name',
      miniId: 'Mini ID',
      miniRole: 'Role',
      rolePlayer: 'Player',
      roleNpc: 'NPC',
      roleEnemy: 'Enemy',
      oracleIntro:
        'Keywords rolled by the Oracle for plot twists (one entry per line). Default tables are ready to play.',
      restoreDefaults: 'Restore defaults',
      oracleActions: 'Actions (verbs)',
      oracleThemes: 'Themes (topics)',
      oracleFocus: 'Random event focus',
      fixErrorsHeading: 'Please fix the following before saving:',
      saving: 'Saving...',
      saveChanges: 'Save changes',
      saveScenario: 'Save scenario',
      importedNotice: (fileName) =>
        `Loaded "${fileName}". You can tweak it below and click "Save scenario".`,
      importParseError:
        'Could not parse JSON file. Please check that the file has valid JSON syntax.',
      exportError: 'Could not export JSON file in this browser.',
      builtinOverwriteError:
        'Cannot overwrite the built-in default scenario. Change the Identifier (ID) field.',
    },
    oracle: {
      exceptionalYes: 'Exceptional YES',
      yes: 'YES',
      no: 'NO',
      exceptionalNo: 'Exceptional NO',
      sceneNormal: 'Normal scene',
      sceneAltered: 'Altered scene',
      sceneInterrupt: 'Scene interrupt',
      defaultTarget: 'Party',
      defaultSkill: 'Check',
    },
  },
};
