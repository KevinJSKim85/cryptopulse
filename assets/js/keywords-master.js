(function () {
  'use strict';

  const CATEGORIES = ['geopolitics', 'economy', 'crypto', 'social', 'institutions'];

  const CATEGORY_META = {
    geopolitics: { label: 'GEOPOLITICS', shortLabel: 'GEO', color: '#6b8aff', hue: 225, description: 'Leaders, conflicts, diplomacy, sanctions, trade wars, international bodies — forces that reshape capital flows.' },
    economy: { label: 'ECONOMY', shortLabel: 'ECO', color: '#ffb547', hue: 38, description: 'Central banks, macro metrics, markets, liquidity, inflation cycles — the tide that lifts or sinks all risk assets.' },
    crypto: { label: 'CRYPTO', shortLabel: 'CRY', color: '#00d9a3', hue: 160, description: 'Coins, DeFi, on-chain, ETFs, halvings, stablecoins — the direct terrain.' },
    social: { label: 'SOCIAL CLIMATE', shortLabel: 'SOC', color: '#ff5e9c', hue: 330, description: 'Retail sentiment, slang, memes, platform buzz — the temperature of the crowd.' },
    institutions: { label: 'INSTITUTIONS', shortLabel: 'INS', color: '#e4e7f0', hue: 220, description: 'Regulators and international bodies. Their announcements are binary market events.' }
  };

  const LEXICONS = {
    geopolitics: {
      en: [
        'trump','donald trump','biden','joe biden','kamala harris','xi','xi jinping','putin','vladimir putin','macron','emmanuel macron','merz','friedrich merz','olaf scholz','scholz','sunak','rishi sunak','starmer','keir starmer','kishida','fumio kishida','ishiba','yoon','yoon suk yeol','modi','narendra modi','netanyahu','benjamin netanyahu','bibi','erdogan','recep erdogan','lula','bolsonaro','milei','javier milei','zelensky','volodymyr zelensky','kim jong un','mbs','mohammed bin salman','khamenei','raisi','pezeshkian','orban','viktor orban','meloni','giorgia meloni','salvini','le pen','marine le pen','abbas','haniyeh','sinwar','nasrallah','assad','bashar al assad','maduro','nicolas maduro','duda','tusk','donald tusk',
        'ukraine','russia','taiwan','china','north korea','south korea','iran','israel','gaza','palestine','west bank','red sea','strait of hormuz','south china sea','kashmir','afghanistan','syria','lebanon','yemen','libya','venezuela','myanmar','niger','sudan','ethiopia','tigray','crimea','donbas','donbass','eastern ukraine','kyiv','moscow','beijing','tehran','tel aviv','pyongyang','seoul','tokyo','taipei','hong kong','kurdistan','balochistan','sahel','horn of africa','black sea','baltic states','nagorno karabakh','balkans','middle east','indo pacific','arctic','south caucasus',
        'election','presidential election','midterm','primary','coup','ceasefire','invasion','war','world war','proxy war','sanctions','sanction','tariff','tariffs','trade war','trade deal','trade talks','summit','bilateral','trilateral','diplomatic','diplomacy','peace talks','peace deal','de-escalation','escalation','retaliation','retaliatory','strike','airstrike','missile','ballistic missile','hypersonic','drone','drone strike','nuclear','nuclear weapon','nuclear test','chemical weapon','cyberattack','espionage','intelligence leak','spy','hostage','evacuation','refugee','sanctions relief','sanctions lift','export controls','export ban','import ban','chip ban','blockade','embargo','freeze assets','asset seizure','frozen reserves','border closure','border tension','protest','uprising','insurgency','rebellion','civil war','martial law','regime change','assassination','coup attempt','political unrest','crackdown','mass arrest','detention','opposition leader','impeachment','no confidence','snap election','annexation','mobilization','conscription',
        'un','united nations','nato','eu','european union','g7','g20','brics','asean','opec','opec+','wto','who','world bank','un security council','unsc','general assembly','icc','international criminal court','icj','arab league','african union','gcc','shanghai cooperation','sco','quad','aukus','five eyes','commonwealth','council of europe',
        'proxy war','cold war','new cold war','decoupling','de-dollarization','dedollarization','multipolar','unipolar','hegemon','hegemony','sphere of influence','spheres of influence','belt and road','bri','one belt one road','string of pearls','thucydides trap','grey zone','hybrid warfare','soft power','hard power','strategic ambiguity','strategic autonomy','energy weapon','food security','rare earths','semiconductor war','chip war','tech decoupling','friend shoring','near shoring','reshoring'
      ],
      kr: [
        '트럼프','바이든','해리스','시진핑','푸틴','마크롱','숄츠','스타머','기시다','이시바','윤석열','모디','네타냐후','에르도안','룰라','밀레이','젤렌스키','김정은','빈 살만','하메네이','오르반','멜로니','르펜','마두로','아사드',
        '우크라이나','러시아','대만','중국','북한','한반도','이란','이스라엘','가자','팔레스타인','홍해','남중국해','카슈미르','아프간','시리아','레바논','예멘','리비아','베네수엘라','미얀마','수단','에티오피아','크림','돈바스','키이우','모스크바','베이징','테헤란','평양','서울','도쿄','타이베이','홍콩','중동','인도태평양',
        '대선','총선','쿠데타','휴전','침공','전쟁','세계대전','대리전','제재','관세','무역전쟁','무역협정','정상회담','양자회담','외교','외교정책','평화회담','확전','보복','공습','미사일','탄도미사일','극초음속','드론','핵실험','핵무기','화학무기','사이버공격','사이버전','간첩','인질','피난민','제재 완화','제재 해제','수출통제','수출금지','반도체 규제','봉쇄','금수조치','자산동결','국경폐쇄','국경긴장','시위','봉기','반란','내전','계엄령','정권교체','암살','쿠데타 시도','정치불안','진압','대량체포','구금','야당 지도자','탄핵','조기 총선','병합','동원령','징집',
        '유엔','유엔안보리','나토','유럽연합','g7','g20','브릭스','아세안','오펙','아랍연맹','아프리카연맹','쿼드','오커스',
        '신냉전','탈동조화','탈달러화','다극화','일대일로','강대국','세력권','양안관계','남북관계','한미동맹','한중관계','한일관계','한러관계','블록화','공급망 재편','프렌드쇼어링','리쇼어링','경제안보','에너지안보','식량안보','반도체 전쟁','칩 전쟁'
      ]
    },
    economy: {
      en: [
        'fed','federal reserve','fomc','powell','jerome powell','jay powell','fed chair','ecb','european central bank','christine lagarde','lagarde','boj','bank of japan','kazuo ueda','ueda','pboc','peoples bank of china','boe','bank of england','andrew bailey','bailey','rba','reserve bank of australia','boc','bank of canada','tiff macklem','snb','swiss national bank','bok','bank of korea','rhee chang yong','rbi','reserve bank of india','shaktikanta das','saudi central bank','turkish central bank','cbrt','cbr','central bank of russia','banxico','bcb','banco central',
        'rate hike','rate cut','rate decision','rate path','rate pause','rate hold','hawkish','dovish','hawkish pivot','dovish pivot','hawkish surprise','dovish surprise','forward guidance','dot plot','fed minutes','fomc minutes','qe','quantitative easing','qt','quantitative tightening','balance sheet','balance sheet runoff','taper','tapering','pivot','fed pivot','higher for longer','lower for longer','emergency cut','emergency hike','policy error','policy mistake','yield curve control','ycc','operation twist',
        'cpi','core cpi','pce','core pce','headline cpi','headline pce','ppi','gdp','real gdp','nominal gdp','nfp','nonfarm payrolls','non-farm payrolls','adp','unemployment','unemployment rate','jobless claims','initial jobless claims','continuing claims','ism','ism manufacturing','ism services','pmi','manufacturing pmi','services pmi','composite pmi','retail sales','consumer spending','industrial production','housing starts','housing market','case-shiller','new home sales','existing home sales','consumer confidence','consumer sentiment','umich','michigan sentiment','empire state','philly fed','chicago pmi','durable goods','factory orders','capex','business inventories','trade balance','current account','budget deficit','fiscal deficit','debt to gdp','jolts','quits rate','average hourly earnings','labor force participation','u-3','u-6','beige book','tankan',
        'spx','s&p 500','sp500','nasdaq','nasdaq 100','ndx','dow','dow jones','djia','russell 2000','rut','vix','fear index','dxy','dollar index','wti','wti crude','brent','brent crude','gold','silver','copper','natural gas','nat gas','treasuries','us treasuries','10-year yield','10y yield','2-year yield','2y yield','30-year yield','yield curve','inverted yield curve','yield curve inversion','credit spreads','high yield spreads','investment grade','ig spreads','junk bonds','high yield bonds','mortgage rates','mbs','tips','real yields','bund','gilt','jgb','nikkei','hang seng','kospi','shanghai composite','ftse','dax','cac','stoxx','msci','emerging markets','em equities',
        'inflation','inflationary','deflation','disinflation','stagflation','reflation','recession','recessionary','depression','soft landing','hard landing','no landing','liquidity','global liquidity','m2','money supply','velocity of money','monetary policy','fiscal policy','fiscal stimulus','monetary stimulus','debt ceiling','debt ceiling crisis','government shutdown','fiscal cliff','repo market','reverse repo','rrp','bank reserves','discount window','bank term funding program','btfp','liquidity crunch','credit crunch','credit conditions','financial conditions','zero bound','negative rates','helicopter money','mmt','modern monetary theory','supply shock','demand shock','wage price spiral','base effects','sticky inflation','shelter inflation','core goods','core services',
        'dollar','strong dollar','weak dollar','weaker dollar','stronger dollar','dollar strength','dollar weakness','euro','yen','pound sterling','yuan','renminbi','swiss franc','currency crisis','devaluation','revaluation','dollar milkshake','reserve currency','petrodollar','carry trade','fx intervention','currency peg','yen intervention','hard currency',
        'opec cut','opec increase','spr','strategic petroleum reserve','oil inventories','api inventories','eia inventories','lng','liquefied natural gas','opec quota','russian oil cap','gas crisis','energy crisis','oil shock','supply cut','production cut','shale','permian'
      ],
      kr: [
        '연준','미연준','연방준비제도','파월','제롬 파월','ecb','유럽중앙은행','라가르드','일본은행','boj','우에다','인민은행','pboc','영란은행','호주중앙은행','한은','한국은행','이창용','금통위','기준금리','정책금리','금리 인상','금리 인하','금리 동결','금리 결정','매파','비둘기파','매파적','비둘기파적','긴축','완화','양적완화','양적긴축','테이퍼링','포워드 가이던스','점도표','연준 의사록','피벗','연착륙','경착륙','정책 실기',
        '인플레이션','디플레이션','스태그플레이션','디스인플레이션','물가상승','물가상승률','물가지수','소비자물가','생산자물가','근원물가','근원 cpi','근원 pce','기대인플레이션','gdp','경제성장률','국내총생산','실질 gdp','고용지표','실업률','비농업고용','신규 실업수당','가계지출','소매판매','제조업지수','pmi','서비스업 pmi','내구재주문','경기침체','침체','공급충격','수요충격',
        '미국채','국채','10년물','2년물','장단기 금리차','장단기 금리역전','스프레드','크레딧 스프레드','하이일드','국고채','회사채','모기지 금리','실질금리','물가연동채','나스닥','다우','s&p','sp500','코스피','코스닥','니케이','상해종합','항셍','공포지수','vix','dxy','달러인덱스',
        '달러','달러화','달러강세','달러약세','원화','원달러 환율','환율','외환','외환보유액','엔화','유로','위안','위안화','엔저','엔 개입','통화위기','기축통화','평가절하',
        '유가','wti','브렌트유','천연가스','lng','금','은','구리','원자재','감산','공급 차질','에너지 위기','유동성','통화정책','재정정책','재정적자','예산','부채한도','셧다운','경기부양','경기부양책','양적완화 종료','증세','감세','세제 개편','수출','수입','무역수지','경상수지','반도체 수출','반도체 불황','부동산','주택시장','부동산 가격','전세','월세','가계부채','한국 경제','경기 둔화'
      ]
    },
    crypto: {
      en: [
        'bitcoin','btc','ethereum','eth','solana','sol','xrp','ripple','bnb','binance coin','cardano','ada','dogecoin','doge','tron','trx','avalanche','avax','polkadot','dot','chainlink','link','polygon','matic','cosmos','atom','near','ton','toncoin','aptos','apt','sui','injective','inj','sei','arbitrum','arb','optimism','op','base','starknet','strk','zksync','scroll','mantle','mnt','celestia','tia','bittensor','tao','render','rndr','fetch.ai','fet','worldcoin','wld','jupiter','jup','jito','jto','pyth','ordi','ordinals','brc-20','runes','stacks','stx','litecoin','ltc','bitcoin cash','bch','monero','xmr','zcash','zec','ethereum classic','etc','filecoin','fil','hedera','hbar','algorand','algo','tezos','xtz','eos','iota','neo','vechain','vet','theta','icp','internet computer','flow','kaspa','kas','dymension','dym','manta','blast','mode','linea','taiko','fuel network','monad',
        'pepe','shiba inu','shib','bonk','wif','dogwifhat','floki','brett','mog','popcat','neiro','memecoin','memecoin season','memecoin mania','goat','slerf','book of meme','bome','pnut','fartcoin','moodeng','chillguy',
        'usdt','tether','usdc','circle','dai','makerdao','frax','pyusd','paypal usd','fdusd','tusd','lusd','mim','stablecoin','depeg','depegged','repeg','cbdc','digital euro','digital yuan','e-cny','digital dollar','fedcoin','ustc','terra usd','euroc','gusd','usde','ethena',
        'defi','tvl','total value locked','uniswap','uni','sushiswap','curve','crv','aave','compound','comp','maker','mkr','lido','ldo','liquid staking','lsd','liquid restaking','lrt','eigenlayer','eigen','restaking','yield farming','yield','apy','apr','impermanent loss','flash loan','flash loan exploit','amm','dex','centralized exchange','cex','decentralized exchange','perpetual','perp','perpetuals','gmx','dydx','synthetix','snx','pendle','pendle finance','rocket pool','rpl','aerodrome','velodrome','pancakeswap','cake','convex','cvx','balancer','bal','yearn','yfi','1inch','morpho','spark','kamino','drift','raydium','orca','jupiter dex','thorchain','rune',
        'etf','spot etf','futures etf','bitcoin etf','ethereum etf','solana etf','btc etf','eth etf','sol etf','leveraged etf','etp','etn','grayscale','gbtc','ibit','fbtc','blackrock etf','fidelity etf','arkb','bitb','ezbc','hodl','brrr','btco','ethe','eth spot etf','etf approval','etf inflows','etf outflows','etf net inflows','etf net outflows','etf launch','etf listing',
        'futures','options','cme futures','cme bitcoin futures','cme eth futures','basis','cash and carry','carry trade','funding rate','open interest','oi','liquidation','liquidated','long liquidation','short liquidation','long squeeze','short squeeze','forced liquidation','cascade liquidation','liquidation cascade','liquidation map','leverage','leverage ratio','implied volatility','iv','deribit options','max pain','gamma squeeze','options expiry','opex','quarterly expiry',
        'halving','halvening','block reward','difficulty','hash rate','hashrate','miners','mining','miner capitulation','mempool','gas','gas fees','gas price','gwei','mev','maximal extractable value','utxo','nonce','block height','genesis','merge','the merge','shanghai upgrade','shapella','dencun','cancun','pectra','prague electra','blobs','proto-danksharding','danksharding','sharding','rollup','optimistic rollup','zk rollup','validity proof','fraud proof','data availability','da layer','sequencer','bridge','cross chain','lightning network','taproot','ordinal inscriptions','inscriptions','segwit',
        'whale','whales','whale accumulation','whale distribution','whale alert','smart money','on-chain','on-chain metrics','onchain','exchange inflow','exchange outflow','netflow','exchange reserves','realized cap','realized price','stock to flow','s2f','puell multiple','mvrv','sopr','hodl wave','hodl waves','age bands','lth','sth','long term holder','short term holder','coin days destroyed','cdd','active addresses','nupl','reserve risk','dormancy',
        'hack','exploit','exploited','rug pull','rugpull','rug','carpet pull','scam','ponzi','honeypot','flash loan attack','bridge hack','bridge exploit','smart contract vulnerability','reentrancy','governance attack','price manipulation','wash trading','pump and dump','pig butchering','private key leak','seed phrase','phishing',
        'institutional adoption','institutional investors','corporate treasury','microstrategy','mstr','saylor','michael saylor','tesla btc','square','block inc','nasdaq btc','asset manager','hedge fund','sovereign wealth fund','pension fund','blackrock','fidelity','van eck','vaneck','ark invest','wisdomtree','galaxy digital','pantera capital','coinfund','a16z','paradigm','multicoin','dragonfly','jump crypto','cumberland','wintermute','gsr','b2c2','bitwise','21shares','valkyrie',
        'crypto regulation','crypto framework','mica','mica regulation','travel rule','kyc','aml','anti money laundering','custody rule','wells notice','enforcement action','howey test','security token','commodity token','registration statement','no action letter','consent order','disgorgement',
        'coinbase','binance','cz','changpeng zhao','kraken','okx','bitfinex','bitstamp','gemini','bybit','bitget','kucoin','mexc','huobi','htx','upbit','bithumb','korbit','tether company','paxos','ftx','alameda','celsius','voyager','blockfi','genesis trading','bitmex','deribit','crypto.com','robinhood crypto',
        'tge','token generation event','airdrop','testnet','mainnet','mainnet launch','ido','ico','launchpad','token unlock','vesting','cliff','unlock schedule','tokenomics','fdv','fully diluted valuation','market cap','circulating supply','max supply','genesis drop','retroactive airdrop','points program','season 1','real yield','rwa','real world assets','tokenization','tokenized treasuries','buidl','ondo','mantra','om'
      ],
      kr: [
        '비트코인','이더리움','솔라나','리플','바이낸스코인','카르다노','도지코인','트론','아발란체','폴카닷','체인링크','폴리곤','코스모스','톤','앱토스','수이','아비트럼','옵티미즘','베이스','알트코인','메이저코인','밈코인','도지','시바이누','페페','본크','스테이블코인','테더','유에스디씨','다이','디파이','tvl','유니스왑','에이브','컴파운드','리도','리퀴드 스테이킹','리스테이킹','아이겐레이어','일드 파밍','이자 농사','플래시론','덱스','cex','현물 etf','비트코인 etf','이더리움 etf','선물 etf','etf 승인','etf 거부','etf 연기','etf 순유입','etf 순유출','그레이스케일','블랙록','피델리티','반감기','해시레이트','채굴','채굴자','매집','고래','고래 입금','고래 출금','거래소 입금','거래소 출금','숏 포지션','롱 포지션','청산','대규모 청산','숏 스퀴즈','롱 스퀴즈','미결제약정','펀딩비','레버리지','옵션 만기','해킹','익스플로잇','러그풀','먹튀','폰지','스캠','피싱','에어드랍','에어드롭','상장','상장 폐지','토큰 언락','토크노믹스','업비트','빗썸','코인원','코빗','고팍스','프로비트','코인베이스','바이낸스','오케이엑스','바이비트','스테이킹','리플 소송','xrp 소송','비트코인 현물 etf','이더리움 현물 etf','온체인','온체인 데이터','가상자산','가상화폐','디지털 자산','원화마켓','김프','김치프리미엄','역프','역프리미엄','트래블 룰','특금법','가상자산이용자보호법','cbdc','디지털 위안','디지털 달러','디지털 유로','rwa','실물자산 토큰화','토큰 증권'
      ]
    },
    social: {
      en: [
        'fear','greed','extreme fear','extreme greed','panic','euphoria','mania','capitulation','depression','despair','hope','hopium','cope','coping','complacency','fomo','fear of missing out','fud','fear uncertainty doubt','vibes','sentiment shift','mood swing','risk on','risk off','animal spirits','blood in the streets','buy the dip','btd','sell the rip','sell the news','buy the rumor','irrational exuberance',
        'hodl','hodling','hodler','moon','mooning','moonshot','lambo','lambos','diamond hands','diamond-handed','paper hands','weak hands','strong hands','wagmi','ngmi','gmi','rekt','got rekt','rektful','degen','degens','ape','aping','aped in','ape in','based','mid','gm','gn','lfg','lets go','bullish af','bearish af','cope','coping hard','normie','boomer','zoomer','maxi','bitcoin maxi','btc maxi','eth maxi','sol maxi','tradfi','tradfi meltdown','crypto bro','crypto sis','shitcoin','shitcoins','alt season','altcoin season','bull market','bear market','crab market','sideways market','chop','choppy','ranging','ranging market','breakout','breakdown','false breakout','fakeout','shakeout','rinse','bull trap','bear trap','dead cat bounce','melt up','melt down','parabolic','parabola','blow off top','accumulation','distribution',
        'retail','retail investors','retail inflow','retail outflow','retail interest','retail buying','retail selling','google trends','google search','app store ranking','coinbase ranking','coinbase app','binance app','metamask downloads','search interest','trending on twitter','trending on x','viral tweet','viral thread',
        'reddit','r/cryptocurrency','r/bitcoin','subreddit','crypto twitter','ct','crypto x','telegram','telegram pump','telegram group','telegram alpha','discord','discord server','farcaster','lens protocol','tiktok','tiktok crypto','youtube','youtuber','crypto influencer','crypto ytber','thread','twitter space','x space','warpcast',
        'influencer beef','twitter beef','hacked account','compromised','rage bait','fud campaign','paid shill','shilling','promotional post','disclaimer missing','pump group','dump group','copy trade','copycat','grift','grifter','celebrity endorsement','sbf','sam bankman fried','caroline ellison','do kwon','kwon','terra collapse','luna collapse','3ac','three arrows','zhu su','kyle davies','alex mashinsky','celsius collapse','ftx collapse',
        'narrative','narrative shift','new narrative','narrative flip','meta','new meta','meta shift','hype cycle','crypto cycle','crypto winter','crypto summer','bull run','bull run narrative','retail cycle','institutional cycle','supercycle','echo bubble','mania phase','denial phase',
        'euphoric','distribution phase','accumulation phase','mark up','mark down','return to mean','mean reversion','crab','santa rally','summer lull','january effect','uptober','red october','green week','wen moon','wen lambo','this is the way','few understand','we are so back','it is over','cooked','super cooked','back','gigabull','megabull'
      ],
      kr: [
        '공포','공포지수','탐욕','극도의 공포','극도의 탐욕','패닉','공황','광기','도파민','포모','에프유디','fud','fomo','불장','베어장','횡보장','조정장','폭락장','바닥','정점','고점','상투','물타기','물린','물렸다','손절','익절','떡락','떡상','존버','존버족','개미','개인투자자','기관','세력','작전주','작전','펌핑','덤핑','존버하다','코인충','코인족','비트코인 맥시','이더리움 맥시','유튜버','크립토 유튜버','크립토 인플루언서','텔레그램 리딩방','리딩방','오픈채팅','오픈카톡','카톡방','호재','악재','뉴스 반영','시세조작','천장','추격매수','패닉셀','투매','매수세','매도세','불장 체감','빠른 회복','반등','급락','급등','대폭락','대폭등'
      ]
    },
    institutions: [
      {id:'sec',abbrev:'SEC',fullName:'U.S. Securities and Exchange Commission',country:'US',aliases:['sec approves','sec rejects','sec lawsuit','sec charges','sec enforcement','sec commissioner','gary gensler','gensler']},
      {id:'cftc',abbrev:'CFTC',fullName:'Commodity Futures Trading Commission',country:'US',aliases:['cftc chairman','rostin behnam']},
      {id:'treasury',abbrev:'US Treasury',fullName:'U.S. Department of the Treasury',country:'US',aliases:['treasury secretary','yellen','janet yellen','scott bessent']},
      {id:'fed',abbrev:'Fed',fullName:'Federal Reserve System',country:'US',aliases:['federal reserve','fomc','fed chair']},
      {id:'ofac',abbrev:'OFAC',fullName:'Office of Foreign Assets Control',country:'US',aliases:['ofac sanctions','ofac list']},
      {id:'fincen',abbrev:'FinCEN',fullName:'Financial Crimes Enforcement Network',country:'US',aliases:['fincen rule']},
      {id:'doj',abbrev:'DOJ',fullName:'U.S. Department of Justice',country:'US',aliases:['justice department','doj charges','doj investigation']},
      {id:'fbi',abbrev:'FBI',fullName:'Federal Bureau of Investigation',country:'US',aliases:['fbi investigation']},
      {id:'occ',abbrev:'OCC',fullName:'Office of the Comptroller of the Currency',country:'US',aliases:[]},
      {id:'fdic',abbrev:'FDIC',fullName:'Federal Deposit Insurance Corporation',country:'US',aliases:['fdic insured']},
      {id:'imf',abbrev:'IMF',fullName:'International Monetary Fund',country:'GLOBAL',aliases:['imf warns','imf report','kristalina georgieva']},
      {id:'worldbank',abbrev:'World Bank',fullName:'World Bank Group',country:'GLOBAL',aliases:['world bank report']},
      {id:'bis',abbrev:'BIS',fullName:'Bank for International Settlements',country:'GLOBAL',aliases:['bis report']},
      {id:'fsb',abbrev:'FSB',fullName:'Financial Stability Board',country:'GLOBAL',aliases:[]},
      {id:'fatf',abbrev:'FATF',fullName:'Financial Action Task Force',country:'GLOBAL',aliases:['fatf grey list','fatf travel rule','fatf guidance']},
      {id:'oecd',abbrev:'OECD',fullName:'Organisation for Economic Co-operation and Development',country:'GLOBAL',aliases:[]},
      {id:'fsc_kr',abbrev:'FSC',fullName:'금융위원회 Financial Services Commission Korea',country:'KR',aliases:['금융위','korea fsc']},
      {id:'fss_kr',abbrev:'FSS',fullName:'금융감독원 Financial Supervisory Service Korea',country:'KR',aliases:['금감원']},
      {id:'bok',abbrev:'BOK',fullName:'한국은행 Bank of Korea',country:'KR',aliases:['한국은행','한은','이창용']},
      {id:'moef_kr',abbrev:'MOEF',fullName:'기획재정부 Ministry of Economy and Finance Korea',country:'KR',aliases:['기재부']},
      {id:'fsa_jp',abbrev:'FSA Japan',fullName:'Financial Services Agency Japan',country:'JP',aliases:['jfsa']},
      {id:'boj',abbrev:'BoJ',fullName:'Bank of Japan',country:'JP',aliases:['bank of japan','ueda','kazuo ueda']},
      {id:'mas',abbrev:'MAS',fullName:'Monetary Authority of Singapore',country:'SG',aliases:['singapore mas']},
      {id:'fca',abbrev:'FCA',fullName:'Financial Conduct Authority UK',country:'UK',aliases:['fca uk']},
      {id:'boe',abbrev:'BoE',fullName:'Bank of England',country:'UK',aliases:['bank of england','bailey','andrew bailey']},
      {id:'ecb',abbrev:'ECB',fullName:'European Central Bank',country:'EU',aliases:['european central bank','lagarde','christine lagarde']},
      {id:'esma',abbrev:'ESMA',fullName:'European Securities and Markets Authority',country:'EU',aliases:['esma guidelines']},
      {id:'bafin',abbrev:'BaFin',fullName:'Federal Financial Supervisory Authority Germany',country:'DE',aliases:[]},
      {id:'pboc',abbrev:'PBoC',fullName:"People's Bank of China",country:'CN',aliases:['peoples bank of china','pboc governor']},
      {id:'sfc_hk',abbrev:'SFC HK',fullName:'Securities and Futures Commission Hong Kong',country:'HK',aliases:['hong kong sfc']},
      {id:'hkma',abbrev:'HKMA',fullName:'Hong Kong Monetary Authority',country:'HK',aliases:[]},
      {id:'vara',abbrev:'VARA',fullName:'Virtual Assets Regulatory Authority Dubai',country:'UAE',aliases:['dubai vara']},
      {id:'rbi',abbrev:'RBI',fullName:'Reserve Bank of India',country:'IN',aliases:['reserve bank of india','shaktikanta das']},
      {id:'csrc',abbrev:'CSRC',fullName:'China Securities Regulatory Commission',country:'CN',aliases:[]}
    ]
  };

  // Compiled matching structures — built once
  const _enRegex = {};
  const _krTerms = {};
  const _instIndex = [];

  function _escape(s) {
    return s.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  }

  function _compile() {
    ['geopolitics', 'economy', 'crypto', 'social'].forEach(function (cat) {
      const terms = LEXICONS[cat].en.slice();
      // Sort by length desc so longer phrases match first
      terms.sort(function (a, b) { return b.length - a.length; });
      const escaped = terms.map(_escape);
      _enRegex[cat] = new RegExp('\\b(?:' + escaped.join('|') + ')\\b', 'gi');
      _krTerms[cat] = LEXICONS[cat].kr.slice();
    });
    LEXICONS.institutions.forEach(function (inst) {
      const patterns = [inst.abbrev, inst.fullName].concat(inst.aliases || [])
        .filter(Boolean)
        .map(_escape);
      _instIndex.push({
        id: inst.id,
        abbrev: inst.abbrev,
        fullName: inst.fullName,
        country: inst.country,
        aliases: inst.aliases || [],
        regex: new RegExp('(?:' + patterns.join('|') + ')', 'i')
      });
    });
  }
  _compile();

  // extractGalaxyKeywords(items, opts) -> {cat: [{word,count,sentiment,articles}]}
  function extractGalaxyKeywords(items, opts) {
    opts = opts || {};
    const catWl = opts.categories ? new Set(opts.categories) : null;
    const regionWl = opts.countries ? new Set(opts.countries) : null;
    const srcFilter = opts.sources || null;

    if (!Array.isArray(items) || items.length === 0) {
      return { geopolitics: [], economy: [], crypto: [], social: [], institutions: [] };
    }

    const pool = items.filter(function (it) {
      if (!it) return false;
      if (regionWl && !regionWl.has(it.region)) return false;
      if (srcFilter) {
        const type = it._sourceType || 'media';
        const tier = it._sourceTier || 'direct';
        const g = type === 'sns' ? srcFilter.sns : srcFilter.media;
        if (g && g[tier] === false) return false;
      }
      return true;
    });

    const result = { geopolitics: [], economy: [], crypto: [], social: [], institutions: [] };
    const acc = { geopolitics: new Map(), economy: new Map(), crypto: new Map(), social: new Map(), institutions: new Map() };

    function bump(cat, word, item) {
      let entry = acc[cat].get(word);
      if (!entry) { entry = { word: word, count: 0, sentiSum: 0, sentiN: 0, articles: [] }; acc[cat].set(word, entry); }
      entry.count += 1;
      const s = item._sentiment;
      if (typeof s === 'number' && !isNaN(s)) { entry.sentiSum += s; entry.sentiN += 1; }
      if (entry.articles.length < 15) {
        entry.articles.push({ title: item.title, link: item.link, source: item.source, region: item.region, pubDate: item.pubDate, sentiment: typeof s === 'number' ? s : 0 });
      }
    }

    try {
      pool.forEach(function (item) {
        const text = (item.title || '') + ' ' + (item.description || '');
        const lower = text.toLowerCase();

        ['geopolitics', 'economy', 'crypto', 'social'].forEach(function (cat) {
          if (catWl && !catWl.has(cat)) return;
          const re = _enRegex[cat];
          re.lastIndex = 0;
          let m;
          const seen = new Set();
          while ((m = re.exec(lower)) !== null) {
            const w = m[0].toLowerCase();
            if (seen.has(w)) continue;
            seen.add(w);
            bump(cat, w, item);
          }
        });

        ['geopolitics', 'economy', 'crypto', 'social'].forEach(function (cat) {
          if (catWl && !catWl.has(cat)) return;
          const terms = _krTerms[cat];
          const seenKr = new Set();
          for (let i = 0; i < terms.length; i++) {
            const t = terms[i];
            if (seenKr.has(t)) continue;
            if (text.indexOf(t) !== -1) {
              seenKr.add(t);
              bump(cat, t, item);
            }
          }
        });

        if (!catWl || catWl.has('institutions')) {
          const seenInst = new Set();
          for (let i = 0; i < _instIndex.length; i++) {
            const inst = _instIndex[i];
            if (seenInst.has(inst.id)) continue;
            if (inst.regex.test(text)) {
              seenInst.add(inst.id);
              bump('institutions', inst.abbrev, item);
            }
          }
        }
      });
    } catch (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[KeywordsMaster] extract error:', err);
      }
      return { geopolitics: [], economy: [], crypto: [], social: [], institutions: [] };
    }

    ['geopolitics', 'economy', 'crypto', 'social', 'institutions'].forEach(function (cat) {
      const arr = Array.from(acc[cat].values()).map(function (e) {
        return {
          word: e.word,
          count: e.count,
          sentiment: e.sentiN ? e.sentiSum / e.sentiN : 0,
          articles: e.articles.sort(function (a, b) {
            return new Date(b.pubDate || 0) - new Date(a.pubDate || 0);
          })
        };
      });
      arr.sort(function (a, b) { return b.count - a.count; });
      result[cat] = arr;
    });

    return result;
  }

  window.KeywordsMaster = {
    CATEGORIES: CATEGORIES,
    CATEGORY_META: CATEGORY_META,
    LEXICONS: LEXICONS,
    extractGalaxyKeywords: extractGalaxyKeywords
  };

  // Dev-only self-test
  if (typeof window !== 'undefined' && window.__KW_TEST) {
    try {
      const sample = [
        {title:'Bitcoin surges past 75k as Fed signals rate cut',description:'Powell dovish, inflation cooling, ETF inflows accelerate',_sentiment:0.5,region:'US'},
        {title:'한국은행 기준금리 동결, 비트코인 급등 기대',description:'연준 금리인하 기대감',_sentiment:0.3,region:'KR'},
        {title:'SEC approves spot Ethereum ETF',description:'Gary Gensler announcement',_sentiment:0.6,region:'US'}
      ];
      const r = extractGalaxyKeywords(sample);
      console.log('[KeywordsMaster self-test]', Object.keys(r).map(function(c){return c+':'+r[c].length;}).join(' '));
    } catch (e) { console.warn('[KeywordsMaster self-test failed]', e); }
  }
})();
