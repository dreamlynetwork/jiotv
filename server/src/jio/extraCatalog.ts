export interface Channel {
  id: string;
  name: string;
  logoUrl: string;
  group: string;
  language: string;
  isDrm: boolean;
  isCatchup?: boolean;
  channelNumber: number;
  /** Jio's set-top-box channel number (`stbChannelNumber`) when the list carries one → M3U tvg-chno. */
  stbNumber?: number;
  /** v3.1 `is_premium`. */
  isPremium?: boolean;
  /** v3.1 `plan_type` ("free", "premium", "guest"...). */
  planType?: string;
  streamUrl?: string;
  licenseKey?: string;
}

export interface EpgProgram {
  title: string;
  description: string;
  startMs: number;
  stopMs: number;
  srno?: string;
  showId?: string;
  showtime?: string;
  catchup?: boolean;
  poster?: string;
  episodeNum?: number;
  rating?: string;
}

export interface ExtraChannel {
  id: string;
  name: string;
  logoUrl: string;
  group: string;
  channelNumber: number;
  streamUrl: string;
  cookie?: string;
  userAgent?: string;
  referer?: string;
  origin?: string;
  licenseKey?: string;
  isMpd: boolean;
  language: string;
  stbNumber?: number;
}

interface ChannelMeta {
  channelId: number;
  cleanName: string;
  group: string;
  language: string;
  stbNumber?: number;
  logoUrl?: string;
}

export const ZEE_M3U_URL = "https://raw.githubusercontent.com/rathee-ashish/zee-playlist/main/zee.m3u";
export const REXZ_M3U_URL = "https://raw.githubusercontent.com/maybetv/Jo/refs/heads/main/playlist/Rexz.m3u";
export const SONY_M3U_URL = "https://vk-playlist.pages.dev/sony.m3u";
export const LIVE_COOKIE_URL = "https://allinonereborn2.online/jtv-fetch/jstarcookie/cookie.json";

export interface LocalPlaylistSource {
  key: string;
  group: string;
  language: string;
  url: string;
}

export const TAMIL_LOCAL_PLAYLISTS: readonly LocalPlaylistSource[] = [
  {
    key: "ashokadigital",
    group: "Ashoka Digital TV",
    language: "Tamil",
    url: "https://raw.githubusercontent.com/amazeyourself/m3u/refs/heads/main/ashokadigital.m3u",
  },
  {
    key: "maduraiiptv",
    group: "Madurai IP TV",
    language: "Tamil",
    url: "https://raw.githubusercontent.com/amazeyourself/m3u/refs/heads/main/maduraiiptv.m3u",
  },
  {
    key: "jayamott",
    group: "Jayam OTT",
    language: "Tamil",
    url: "https://raw.githubusercontent.com/amazeyourself/m3u/refs/heads/main/jayamott.m3u",
  },
  {
    key: "joshuaott",
    group: "Joshua OTT",
    language: "Tamil",
    url: "https://raw.githubusercontent.com/amazeyourself/m3u/refs/heads/main/joshuaott.m3u",
  },
  {
    key: "vinayagaott",
    group: "Vinayaga OTT",
    language: "Tamil",
    url: "https://raw.githubusercontent.com/amazeyourself/m3u/refs/heads/main/vinayagaott.m3u",
  },
];

// v10: adds Tamil Local TV M3U playlists (Ashoka Digital TV, Madurai IP TV, Jayam OTT, Joshua OTT, Vinayaga OTT).
const CACHE_FILE_NAME = "extra_channels_cache_v10.json";
const COOKIE_CACHE_FILE_NAME = "extra_cookies_cache.json";

const CHANNEL_METADATA: Record<string, ChannelMeta> = {
  // Malayalam Channels
  asianethd: { channelId: 443, cleanName: "Asianet HD", group: "Entertainment", language: "Malayalam", stbNumber: 941, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_HD.png" },
  asianet: { channelId: 1118, cleanName: "Asianet", group: "Entertainment", language: "Malayalam", stbNumber: 942, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Asianet.png" },
  asianetmovies: { channelId: 459, cleanName: "Asianet Movies", group: "Movies", language: "Malayalam", stbNumber: 943, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_Movies.png" },
  amritatv: { channelId: 723, cleanName: "Amrita TV", group: "Entertainment", language: "Malayalam", stbNumber: 944, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Amrita_TV.png" },
  ddmalayalam: { channelId: 699, cleanName: "DD Malayalam", group: "Entertainment", language: "Malayalam", stbNumber: 945, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/DD_Malayalam.png" },
  kairalinews: { channelId: 725, cleanName: "Kairali News", group: "News", language: "Malayalam", stbNumber: 946, logoUrl: "https://dtil.tmsimg.com/assets/s143246_ld_h15_aa.png?lock=720x540" },
  jeevantv: { channelId: 842, cleanName: "Jeevan TV", group: "Entertainment", language: "Malayalam", stbNumber: 947, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Jeevan_TV.png" },
  kappatv: { channelId: 786, cleanName: "Kappa TV", group: "Music", language: "Malayalam", stbNumber: 948, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Kappa_TV.png" },
  flowerstv: { channelId: 634, cleanName: "Flowers TV", group: "Entertainment", language: "Malayalam", stbNumber: 949, logoUrl: "https://dtil.tmsimg.com/assets/s143065_ld_h15_aa.png?lock=720x540" },
  jaihindtv: { channelId: 465, cleanName: "Jaihind TV", group: "Entertainment", language: "Malayalam", stbNumber: 950, logoUrl: "https://dtil.tmsimg.com/assets/s143217_ld_h15_aa.png?lock=720x540" },
  darshanatv: { channelId: 8004, cleanName: "Darshana TV", group: "Entertainment", language: "Malayalam", stbNumber: 951, logoUrl: "https://dtil.tmsimg.com/assets/s142774_ld_h15_aa.png?lock=720x540" },
  goodnesstv: { channelId: 8005, cleanName: "Goodness TV", group: "Religious", language: "Malayalam", stbNumber: 952, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Goodness_TV.png" },
  mazhavilmanoramahd: { channelId: 844, cleanName: "Mazhavil Manorama HD", group: "Entertainment", language: "Malayalam", stbNumber: 953, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Mazhavil_Manorama_HD.png" },
  mazhavilmanorama: { channelId: 648, cleanName: "Mazhavil Manorama", group: "Entertainment", language: "Malayalam", stbNumber: 954, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Mazhavil_Manorama.png" },
  manoramanews: { channelId: 662, cleanName: "Manorama News", group: "News", language: "Malayalam", stbNumber: 955, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Manorama_News.png" },
  mathrubhuminews: { channelId: 780, cleanName: "Mathrubhumi News", group: "News", language: "Malayalam", stbNumber: 956, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Mathrubhumi_News.png" },
  asianetnews: { channelId: 180, cleanName: "Asianet News", group: "News", language: "Malayalam", stbNumber: 957, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_News.png" },
  "24news": { channelId: 1250, cleanName: "24 News", group: "News", language: "Malayalam", stbNumber: 958, logoUrl: "https://sund-images.sunnxt.com/202222/300x300_24News_202222_d63feca0-79ae-47ea-b75a-66c17d456f4c.png" },
  twentyfournews: { channelId: 1250, cleanName: "Twenty Four News", group: "News", language: "Malayalam", stbNumber: 958, logoUrl: "https://sund-images.sunnxt.com/202222/300x300_24News_202222_d63feca0-79ae-47ea-b75a-66c17d456f4c.png" },
  news18kerala: { channelId: 965, cleanName: "News18 Kerala", group: "News", language: "Malayalam", stbNumber: 959, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NEWS18_KERALA/images/LOGO_HD/image.png" },
  mediaone: { channelId: 910, cleanName: "Media One", group: "News", language: "Malayalam", stbNumber: 960, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_MEDIA_ONE/images/LOGO_HD/image.png" },
  mediaonetv: { channelId: 910, cleanName: "Media One TV", group: "News", language: "Malayalam", stbNumber: 960, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_MEDIA_ONE/images/LOGO_HD/image.png" },
  reportertv: { channelId: 1408, cleanName: "Reporter TV", group: "News", language: "Malayalam", stbNumber: 975, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Reporter_TV.png" },
  janamtv: { channelId: 810, cleanName: "Janam TV", group: "News", language: "Malayalam", stbNumber: 976, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Janam_TV.png" },
  newsmalayalam24x7: { channelId: 3184, cleanName: "News Malayalam 24x7", group: "News", language: "Malayalam", stbNumber: 977, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NEWS_MALAYALAM_24X7/images/LOGO_HD/image.png" },
  kairalitv: { channelId: 710, cleanName: "Kairali TV", group: "Entertainment", language: "Malayalam", stbNumber: 978, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Kairali_TV.png" },
  kairaliwe: { channelId: 731, cleanName: "Kairali We", group: "Movies", language: "Malayalam", stbNumber: 979, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_KAIRALI_WE/images/LOGO_HD/image.png" },
  kairaliwetv: { channelId: 731, cleanName: "Kairali WE TV", group: "Movies", language: "Malayalam", stbNumber: 979, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_KAIRALI_WE/images/LOGO_HD/image.png" },
  asianetcinema: { channelId: 8029, cleanName: "Asianet Cinema", group: "Movies", language: "Malayalam", stbNumber: 980, logoUrl: "https://mena-img-cdn-lb.aws.playco.com/ev-livechannels-avod/AVODASIANETCINEMAY2025MML/AVODASIANETCINEMAY2025MML-title-logo-en.png" },
  safaritv: { channelId: 1666, cleanName: "Safari TV", group: "Infotainment", language: "Malayalam", stbNumber: 981, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Safari_TV.png" },
  kitevicters: { channelId: 1429, cleanName: "Kite Victers", group: "Education", language: "Malayalam", stbNumber: 982, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/KITE_Victers.png" },
  rajmusixmalayalam: { channelId: 739, cleanName: "Raj Musix Malayalam", group: "Music", language: "Malayalam", stbNumber: 983, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_RAJ_MUSIX_MALAYALAM/images/LOGO_HD/image.png" },
  rajmusicmalayalam: { channelId: 739, cleanName: "Raj Music Malayalam", group: "Music", language: "Malayalam", stbNumber: 983, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_RAJ_MUSIX_MALAYALAM/images/LOGO_HD/image.png" },
  rajnewsmalayalam: { channelId: 650, cleanName: "Raj News Malayalam", group: "News", language: "Malayalam", stbNumber: 984, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Raj_News_Malayalam.png" },
  keralavision: { channelId: 8034, cleanName: "Kerala Vision", group: "Entertainment", language: "Malayalam", stbNumber: 985, logoUrl: "https://i.imgur.com/SWNjyyp.png" },
  shekinahtv: { channelId: 2004, cleanName: "Shekinah TV", group: "Religious", language: "Malayalam", stbNumber: 986, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Shekinah.png" },
  shalomtv: { channelId: 606, cleanName: "Shalom TV", group: "Religious", language: "Malayalam", stbNumber: 987, logoUrl: "https://dtil.tmsimg.com/assets/s143774_ld_h15_aa.png?lock=720x540" },
  shalom: { channelId: 606, cleanName: "Shalom", group: "Religious", language: "Malayalam", stbNumber: 987, logoUrl: "https://dtil.tmsimg.com/assets/s143774_ld_h15_aa.png?lock=720x540" },
  harvesttv: { channelId: 1643, cleanName: "Harvest TV", group: "Religious", language: "Malayalam", stbNumber: 988, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_HARVEST_TV_24X7/images/LOGO_HD/image.png" },
  kaumudytv: { channelId: 563, cleanName: "Kaumudy TV", group: "Entertainment", language: "Malayalam", stbNumber: 989, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Kaumudy_TV.png" },
  bigtv24x7: { channelId: 3567, cleanName: "Big TV 24x7", group: "News", language: "Malayalam", stbNumber: 990, logoUrl: "https://i.postimg.cc/rpHrRxR5/big_tv_malayalam.png" },
  pularitv: { channelId: 8040, cleanName: "Pulari TV", group: "Entertainment", language: "Malayalam", stbNumber: 991, logoUrl: "https://i.imgur.com/v5urG30.png" },
  anandtv: { channelId: 8041, cleanName: "Anand TV", group: "Entertainment", language: "Malayalam", stbNumber: 992, logoUrl: "https://i.imgur.com/5VOPFzs.png" },
  realnewskerala: { channelId: 8042, cleanName: "Real News Kerala", group: "News", language: "Malayalam", stbNumber: 993, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Real_News_Kerala.png" },
  pravasichannel: { channelId: 8043, cleanName: "Pravasi Channel", group: "Entertainment", language: "Malayalam", stbNumber: 994, logoUrl: "https://i.imgur.com/1dHarb7.png" },
  kannurvision: { channelId: 8044, cleanName: "Kannur Vision", group: "News", language: "Malayalam", stbNumber: 995, logoUrl: "https://i.imgur.com/FCXqPer.png" },
  wayanadvision: { channelId: 8045, cleanName: "Wayanad Vision", group: "Entertainment", language: "Malayalam", stbNumber: 996, logoUrl: "https://i.imgur.com/yF2C4Dt.png" },
  wayanadvisionmovies: { channelId: 8046, cleanName: "Wayanad Vision Movies", group: "Movies", language: "Malayalam", stbNumber: 997, logoUrl: "https://play-lh.googleusercontent.com/UxJ6sG6LdpaAXZOvR8EJyYa9PVx3gZWzetMe6MKHeguGSyyDHBDzKX5gN6Z75cQCni609w3YyuLSlE5qWPhG-Q" },
  cmalayalamtv: { channelId: 8047, cleanName: "C Malayalam TV", group: "Entertainment", language: "Malayalam", stbNumber: 998, logoUrl: "https://i.imgur.com/rpg0bQA.png" },
  citychannelhd: { channelId: 8048, cleanName: "City Channel HD", group: "Entertainment", language: "Malayalam", stbNumber: 999, logoUrl: "https://play-lh.googleusercontent.com/jVbypmZKBHnQD2xcN_p_6CitA-oxAzm_iU5HePN8mmAppOwH5BJaV5taGNdbsIpUyqM" },
  southvision: { channelId: 8049, cleanName: "South Vision", group: "Entertainment", language: "Malayalam", stbNumber: 1000, logoUrl: "https://play-lh.googleusercontent.com/R8Z8juih4xjZthHZeKnFqJTLFmf-GZfRLvcVHdeX7VNw568mvI6mES5LVbvTlPOSO8qoAjDE01fGy93XKkliyg=w512-h512" },
  vbcnews: { channelId: 8050, cleanName: "VBC News", group: "News", language: "Malayalam", stbNumber: 1001, logoUrl: "https://i.imgur.com/SvXCjha.png" },
  utvhd24x7: { channelId: 8051, cleanName: "UTV HD 24x7", group: "Entertainment", language: "Malayalam", stbNumber: 1002, logoUrl: "https://i.ibb.co/BVR60w26/utv-hd-24x7.jpg" },
  mediavisiontv: { channelId: 8052, cleanName: "Mediavision TV", group: "Entertainment", language: "Malayalam", stbNumber: 1003, logoUrl: "https://iptv.mediavisionlive.in/image/Media-Vision-TV.png" },
  harvesttvkeralam: { channelId: 8053, cleanName: "Harvest TV Keralam", group: "Religious", language: "Malayalam", stbNumber: 1004, logoUrl: "https://i.imgur.com/1DyPuIt.png" },
  cityvisionkannur: { channelId: 8054, cleanName: "City Vision Kannur", group: "Entertainment", language: "Malayalam", stbNumber: 1005, logoUrl: "https://play-lh.googleusercontent.com/eO1Si1pAb0f-4E5ZTHqOCvIrcVEtNBOgex-Y6lRQTYaV04mbjQpm4oJKmv42CIM5L12bdbmH6Voh7dXZk6ZW=w240-h480" },
  drishyatv: { channelId: 8055, cleanName: "Drishya TV", group: "Entertainment", language: "Malayalam", stbNumber: 1006, logoUrl: "https://play-lh.googleusercontent.com/P1gCOSlZjwEzxi6wy4zcvqYwBf6SdTXiGhnuIAIW8lNu9Ka-v28vXz2vUFqwFXQH6mCeFkQdphJVjYK0Qj30hQ=w240-h480-rw" },
  wayanadvisionplus: { channelId: 8056, cleanName: "Wayanad Vision Plus", group: "Entertainment", language: "Malayalam", stbNumber: 1007, logoUrl: "https://i.ibb.co/zTZk83Z3/wayand-vision-plus.jpg" },
  cctvkunnamkulam: { channelId: 8057, cleanName: "CCTV Kunnamkulam", group: "Entertainment", language: "Malayalam", stbNumber: 1008, logoUrl: "https://i.ibb.co/ndPywxZ/cctv-logo.jpg" },
  globeontelevision: { channelId: 3565, cleanName: "Globeon Television", group: "Entertainment", language: "Malayalam" },

  // Telugu Channels
  etvteluguhd: { channelId: 1973, cleanName: "ETV Telugu HD", group: "Entertainment", language: "Telugu", stbNumber: 961, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_HD.png" },
  etvplushd: { channelId: 692, cleanName: "ETV Plus HD", group: "Entertainment", language: "Telugu", stbNumber: 962, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Plus_HD.png" },
  etvcinemahd: { channelId: 8011, cleanName: "ETV Cinema HD", group: "Movies", language: "Telugu", stbNumber: 963, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Cinema_HD.png" },
  etvandhrapradesh: { channelId: 614, cleanName: "ETV Andhra Pradesh", group: "News", language: "Telugu", stbNumber: 964, logoUrl: "https://dtil.tmsimg.com/assets/s143024_ld_h9_aa.png?lock=720x540" },
  etvtelangana: { channelId: 630, cleanName: "ETV Telangana", group: "News", language: "Telugu", stbNumber: 965, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Telangana.png" },
  etvlife: { channelId: 570, cleanName: "ETV Life", group: "Lifestyle", language: "Telugu", stbNumber: 966, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Life.png" },
  aasthatelugu: { channelId: 1254, cleanName: "Aastha Telugu", group: "Religious", language: "Telugu", stbNumber: 967, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Aastha_Telugu.png" },
  ddsaptagiri: { channelId: 8014, cleanName: "DD Saptagiri", group: "Entertainment", language: "Telugu", stbNumber: 968, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/DD_Saptagiri.png" },
  ddyadagiri: { channelId: 8015, cleanName: "DD Yadagiri", group: "Entertainment", language: "Telugu", stbNumber: 969, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/DD_Yadagiri.png" },
  abnandhrajyoti: { channelId: 8016, cleanName: "ABN Andhra Jyoti", group: "News", language: "Telugu", stbNumber: 970, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ABN.png" },
  "10tv": { channelId: 8017, cleanName: "10 TV", group: "News", language: "Telugu", stbNumber: 971, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/10_TV.png" },
  bhakthitv: { channelId: 8018, cleanName: "Bhakthi TV", group: "Religious", language: "Telugu", stbNumber: 972, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Bhakti_TV.png" },
  bigtv: { channelId: 8019, cleanName: "BIG TV", group: "News", language: "Telugu", stbNumber: 973, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Big_TV.png" },
  etvcinema: { channelId: 8020, cleanName: "ETV Cinema", group: "Movies", language: "Telugu", stbNumber: 974, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Cinema.png" },

  // Tamil Channels
  starvijay: { channelId: 8101, cleanName: "Star Vijay", group: "Entertainment", language: "Tamil", stbNumber: 1009, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Star_Vijay.png" },
  colorstamilhd: { channelId: 429, cleanName: "Colors Tamil HD", group: "Entertainment", language: "Tamil", stbNumber: 1010, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_COLORS_TAMIL/images/LOGO_HD/image.png" },
  kalaignartv: { channelId: 8103, cleanName: "Kalaignar TV", group: "Entertainment", language: "Tamil", stbNumber: 1011, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Kalaignar_TV.png" },
  kalaignarseithigal: { channelId: 8104, cleanName: "Kalaignar Seithigal", group: "News", language: "Tamil", stbNumber: 1012, logoUrl: "https://dtil.tmsimg.com/assets/s143769_ld_h15_aa.png?lock=720x540" },
  kalaignarmurasu: { channelId: 8105, cleanName: "Kalaignar Murasu", group: "Movies", language: "Tamil", stbNumber: 1013, logoUrl: "https://dtil.tmsimg.com/assets/s143561_ld_h15_aa.png?lock=720x540" },
  isaiaruvi: { channelId: 8106, cleanName: "Isai Aruvi", group: "Music", language: "Tamil", stbNumber: 1014, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_ISAI_ARUVI/images/LOGO_HD/image.png" },
  sirippolitv: { channelId: 8107, cleanName: "Sirippoli TV", group: "Entertainment", language: "Tamil", stbNumber: 1015, logoUrl: "https://dtil.tmsimg.com/assets/s143791_ld_h9_aa.png?lock=720x540" },
  polimertv: { channelId: 8108, cleanName: "Polimer TV", group: "Entertainment", language: "Tamil", stbNumber: 1016, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Polimer_TV.png" },
  polimernews: { channelId: 8109, cleanName: "Polimer News", group: "News", language: "Tamil", stbNumber: 1017, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Polimer_News.png" },
  puthiyathalaimurai: { channelId: 8110, cleanName: "Puthiya Thalaimurai", group: "News", language: "Tamil", stbNumber: 1018, logoUrl: "https://d229kpbsb5jevy.cloudfront.net/yupptvnew/content/common/channel/logos/yattyv.png" },
  thanthitv: { channelId: 8111, cleanName: "Thanthi TV", group: "News", language: "Tamil", stbNumber: 1019, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Thanthi_TV.png" },
  news7tamil: { channelId: 8112, cleanName: "News 7 Tamil", group: "News", language: "Tamil", stbNumber: 1020, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/News7_Tamil.png" },
  news18tamilnadu: { channelId: 8113, cleanName: "News18 Tamil Nadu", group: "News", language: "Tamil", stbNumber: 1021, logoUrl: "https://dtil.tmsimg.com/assets/s143619_ld_h15_aa.png?lock=720x540" },
  newstamil24x7: { channelId: 8114, cleanName: "News Tamil 24x7", group: "News", language: "Tamil", stbNumber: 1022, logoUrl: "https://dtil.tmsimg.com/assets/s143623_ld_h15_aa.png?lock=720x540" },
  ddtamilhd: { channelId: 8115, cleanName: "DD Tamil HD", group: "Entertainment", language: "Tamil", stbNumber: 1023, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_DD_TAMIL/images/LOGO_HD/image.png" },
  ddtamil: { channelId: 8116, cleanName: "DD Tamil", group: "Entertainment", language: "Tamil", stbNumber: 1024, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_DD_TAMIL/images/LOGO_HD/image.png" },
  puthuyugamtv: { channelId: 8117, cleanName: "Puthuyugam TV", group: "Entertainment", language: "Tamil", stbNumber: 1025, logoUrl: "https://dtil.tmsimg.com/assets/s143693_ld_h15_aa.png?lock=720x540" },
  rajtv: { channelId: 8118, cleanName: "Raj TV", group: "Entertainment", language: "Tamil", stbNumber: 1026, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Raj_TV.png" },
  rajdigitalplus: { channelId: 8119, cleanName: "Raj Digital Plus", group: "Movies", language: "Tamil", stbNumber: 1027, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_RAJ_DIGITAL_PLUS/images/LOGO_HD/image.png" },
  rajmusixtamil: { channelId: 8120, cleanName: "Raj Musix Tamil", group: "Music", language: "Tamil", stbNumber: 1028, logoUrl: "https://dtil.tmsimg.com/assets/s143707_ld_h15_aa.png?lock=720x540" },
  makkaltv: { channelId: 8121, cleanName: "Makkal TV", group: "Entertainment", language: "Tamil", stbNumber: 1029, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_MAKKAL_TV/images/LOGO_HD/image.png" },
  malaimurasutv: { channelId: 8122, cleanName: "Malai Murasu TV", group: "News", language: "Tamil", stbNumber: 1030, logoUrl: "https://i.imgur.com/OC5TQxp.png" },
  vasanthtv: { channelId: 8123, cleanName: "Vasanth TV", group: "Entertainment", language: "Tamil", stbNumber: 1031, logoUrl: "https://dtil.tmsimg.com/assets/s144068_ld_h15_aa.png?lock=720x540" },
  vendhartv: { channelId: 8124, cleanName: "Vendhar TV", group: "Entertainment", language: "Tamil", stbNumber: 1032, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Vendhar_TV.png" },
  chithiramtv: { channelId: 8125, cleanName: "Chithiram TV", group: "Kids", language: "Tamil", stbNumber: 1033, logoUrl: "https://i.imgur.com/xv9cWSh.png" },
  "7smusic": { channelId: 8126, cleanName: "7S Music", group: "Music", language: "Tamil", stbNumber: 1034, logoUrl: "https://i.imgur.com/zDiIhdN.png" },
  madhimugamtv: { channelId: 8127, cleanName: "Madhimugam TV", group: "News", language: "Tamil", stbNumber: 1035, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Madhimugam_TV.png" },
  moontv: { channelId: 8128, cleanName: "Moon TV", group: "News", language: "Tamil", stbNumber: 1036, logoUrl: "https://i.imgur.com/3l25EZI.png" },
  velichamtv: { channelId: 8129, cleanName: "Velicham TV", group: "News", language: "Tamil", stbNumber: 1037, logoUrl: "https://upload.wikimedia.org/wikipedia/en/e/e4/Logo_of_Velicham_TV.png" },
  sankaratv: { channelId: 8130, cleanName: "Sankara TV", group: "Religious", language: "Tamil", stbNumber: 1038, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Sri_Sankara.png" },
  madhatv: { channelId: 8131, cleanName: "Madha TV", group: "Religious", language: "Tamil", stbNumber: 1039, logoUrl: "https://dtil.tmsimg.com/assets/s143287_ld_h15_aa.png?lock=720x540" },
  nambikkaitv: { channelId: 8132, cleanName: "Nambikkai TV", group: "Religious", language: "Tamil", stbNumber: 1040, logoUrl: "https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NAMBIKKAI_TV/images/LOGO_HD/image.png" },
  angeltv: { channelId: 8133, cleanName: "Angel TV", group: "Religious", language: "Tamil", stbNumber: 1041, logoUrl: "https://i.imgur.com/qKLEGU7.png" },
  aasthatamil: { channelId: 8134, cleanName: "Aastha Tamil", group: "Religious", language: "Tamil", stbNumber: 1042, logoUrl: "https://i.imgur.com/YQK9ewf.png" },
  tamiljanam: { channelId: 8135, cleanName: "Tamil Janam", group: "News", language: "Tamil", stbNumber: 1043, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Janam_Tamil.png" },
  tamilantv: { channelId: 8136, cleanName: "Tamilan TV", group: "Entertainment", language: "Tamil", stbNumber: 1044, logoUrl: "https://i.imgur.com/xdnNAJn.png" },
  ibctamil: { channelId: 8137, cleanName: "IBC Tamil", group: "Entertainment", language: "Tamil", stbNumber: 1045, logoUrl: "https://i.imgur.com/uVt9vBa.png" },
  ibcbakthi: { channelId: 8138, cleanName: "IBC Bakthi", group: "Religious", language: "Tamil", stbNumber: 1046, logoUrl: "https://i.imgur.com/ZNEz5Wx.png" },
  mksix: { channelId: 8139, cleanName: "MK Six", group: "Entertainment", language: "Tamil", stbNumber: 1047, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/MK_Six.png" },
  vaanaviltv: { channelId: 8140, cleanName: "Vaanavil TV", group: "Music", language: "Tamil", stbNumber: 1048, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/Vaanavil_TV.png" },
  sanatv: { channelId: 8141, cleanName: "Sana TV", group: "Entertainment", language: "Tamil", stbNumber: 1049, logoUrl: "https://i.imgur.com/CR7DGBv.png" },
  sanaplus: { channelId: 8142, cleanName: "Sana Plus", group: "Music", language: "Tamil", stbNumber: 1050, logoUrl: "https://i.imgur.com/N6tKUZv.png" },
  nhtamilgold: { channelId: 8143, cleanName: "NH Tamil Gold", group: "Movies", language: "Tamil", stbNumber: 1051, logoUrl: "https://tvpnlogopus.samsungcloud.tv/platform/image/sourcelogo/vc/00/02/34/IN400061DB_20260623T015348SQUARE.png" },
  dhooltv: { channelId: 8144, cleanName: "Dhool TV", group: "Music", language: "Tamil", stbNumber: 1052, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/DhoolTV.png" },
  aaryaatv: { channelId: 8145, cleanName: "Aaryaa TV", group: "Music", language: "Tamil", stbNumber: 1053, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/aryatvtamil.png" },
  ultimatetv: { channelId: 8146, cleanName: "Ultimate TV", group: "Music", language: "Tamil", stbNumber: 1054, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/utvtamil.png" },
  subintv: { channelId: 8147, cleanName: "Subin TV", group: "Entertainment", language: "Tamil", stbNumber: 1055, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/subintvtamil.png" },
  villagetv: { channelId: 8148, cleanName: "Village TV", group: "Religious", language: "Tamil", stbNumber: 1056, logoUrl: "https://jiotvimages.cdn.jio.com/dare_images/images/VillageTV.png" },
  aaseervathamtv: { channelId: 8149, cleanName: "Aaseervatham TV", group: "Religious", language: "Tamil", stbNumber: 1057, logoUrl: "https://i.imgur.com/GlfrYs7.png" },
  tamilvisiontv: { channelId: 8150, cleanName: "TamilVision TV", group: "Entertainment", language: "Tamil", stbNumber: 1058, logoUrl: "https://i.imgur.com/rntSEDZ.png" },
  marutamtv: { channelId: 8151, cleanName: "Marutam TV", group: "Entertainment", language: "Tamil", stbNumber: 1059, logoUrl: "https://i.imgur.com/cFNw4Af.png" },
  lifetv: { channelId: 8152, cleanName: "Life TV", group: "Religious", language: "Tamil", stbNumber: 1060, logoUrl: "https://i.ibb.co/v1C0bdR/logo-1.png" },
  hebrontv: { channelId: 8153, cleanName: "Hebron TV", group: "Religious", language: "Tamil", stbNumber: 1061, logoUrl: "https://i0.wp.com/hebrontv.in/wp-content/uploads/2023/11/hebron-.png?w=512" },
  arputharyesutv: { channelId: 8154, cleanName: "Arputhar Yesu TV", group: "Religious", language: "Tamil", stbNumber: 1062, logoUrl: "https://arputharyesutv.net/wp-content/uploads/2022/07/AR-LOGO-PNG.png" },
  hosannatv: { channelId: 8155, cleanName: "Hosanna TV", group: "Religious", language: "Tamil", stbNumber: 1063, logoUrl: "https://i.imgur.com/VYorU1L.png" },
  gemtv: { channelId: 8156, cleanName: "Gem TV", group: "News", language: "Tamil", stbNumber: 1064, logoUrl: "https://gemlive.tv/wp-content/uploads/2024/01/final-logo.png" },

  // Zee Channels
  zeetvhd: { channelId: 167, cleanName: "Zee TV HD", group: "Entertainment", language: "Hindi", stbNumber: 104 },
  zeecinemahd: { channelId: 165, cleanName: "Zee Cinema HD", group: "Movies", language: "Hindi", stbNumber: 204 },
  zeetalkies: { channelId: 153, cleanName: "Zee Talkies", group: "Movies", language: "Marathi", stbNumber: 853 },
  andpictureshd: { channelId: 185, cleanName: "And Pictures HD", group: "Movies", language: "Hindi", stbNumber: 208 },
  andpictures: { channelId: 1839, cleanName: "And Pictures", group: "Movies", language: "Hindi", stbNumber: 207 },
  zeeyuva: { channelId: 414, cleanName: "Zee Yuva", group: "Entertainment", language: "Marathi", stbNumber: 858 },
  zee24taas: { channelId: 442, cleanName: "Zee 24 Taas", group: "News", language: "Marathi", stbNumber: 9005 },
  zeemarathi: { channelId: 445, cleanName: "Zee Marathi", group: "Entertainment", language: "Marathi", stbNumber: 851 },
  andtvhd: { channelId: 472, cleanName: "And TV HD", group: "Entertainment", language: "Hindi", stbNumber: 110 },
  zeecinema: { channelId: 484, cleanName: "Zee Cinema", group: "Movies", language: "Hindi", stbNumber: 203 },
  zeeaction: { channelId: 488, cleanName: "Zee Action", group: "Movies", language: "Hindi", stbNumber: 213 },
  zeebollywood: { channelId: 487, cleanName: "Zee Bollywood", group: "Movies", language: "Hindi", stbNumber: 211 },
  zeenews: { channelId: 504, cleanName: "Zee News", group: "News", language: "Hindi", stbNumber: 1007 },
  zeeuttarpradeshuttarakhand: { channelId: 572, cleanName: "Zee UP UK", group: "News", language: "Hindi", stbNumber: 1020 },
  zeeupuk: { channelId: 572, cleanName: "Zee UP UK", group: "News", language: "Hindi", stbNumber: 1020 },
  zing: { channelId: 585, cleanName: "Zing", group: "Music", language: "Hindi", stbNumber: 453 },
  zeebharat: { channelId: 652, cleanName: "Zee Bharat", group: "News", language: "Hindi", stbNumber: 1022 },
  zeepunjabharyanahimachalpradesh: { channelId: 654, cleanName: "Zee Punjab Haryana HP", group: "News", language: "Punjabi", stbNumber: 9029 },
  zeepunjabharyanahimachal: { channelId: 654, cleanName: "Zee Punjab Haryana HP", group: "News", language: "Punjabi", stbNumber: 9029 },
  zeepunjabharyanahp: { channelId: 654, cleanName: "Zee Punjab Haryana HP", group: "News", language: "Punjabi", stbNumber: 9029 },
  zeemadhyapradeshchattisgarh: { channelId: 658, cleanName: "Zee MP Chattisgarh", group: "News", language: "Hindi", stbNumber: 1017 },
  zeempchattisgarh: { channelId: 658, cleanName: "Zee MP Chattisgarh", group: "News", language: "Hindi", stbNumber: 1017 },
  zeebusiness: { channelId: 657, cleanName: "Zee Business", group: "Business News", language: "Hindi", stbNumber: 1011 },
  zeebiharjharkhand: { channelId: 661, cleanName: "Zee Bihar Jharkhand", group: "News", language: "Bhojpuri", stbNumber: 9015 },
  zeerajasthannews: { channelId: 659, cleanName: "Zee Rajasthan", group: "News", language: "Hindi", stbNumber: 1019 },
  zeerajasthan: { channelId: 659, cleanName: "Zee Rajasthan", group: "News", language: "Hindi", stbNumber: 1019 },
  zeedelhincrharyana: { channelId: 724, cleanName: "Zee Delhi NCR Haryana", group: "News", language: "Hindi", stbNumber: 1051 },
  zeetalkieshd: { channelId: 1358, cleanName: "Zee Talkies HD", group: "Movies", language: "Marathi", stbNumber: 854 },
  zeemarathihd: { channelId: 1360, cleanName: "Zee Marathi HD", group: "Entertainment", language: "Marathi", stbNumber: 852 },
  zeetv: { channelId: 1351, cleanName: "Zee TV", group: "Entertainment", language: "Hindi", stbNumber: 103 },
  zeeclassic: { channelId: 1691, cleanName: "Zee Classic", group: "Movies", language: "Hindi", stbNumber: 217 },
  zeebiskope: { channelId: 1745, cleanName: "Zee Biskope", group: "Movies", language: "Bhojpuri", stbNumber: 878 },
  zeepowerhd: { channelId: 1746, cleanName: "Zee Power HD", group: "Movies", language: "Kannada" },
  zeepunjabi: { channelId: 1751, cleanName: "Zee Punjabi", group: "Entertainment", language: "Punjabi" },
  zeezesthd: { channelId: 2757, cleanName: "Zee Zest HD", group: "Lifestyle", language: "English" },
  zeethirai: { channelId: 2256, cleanName: "Zee Thirai", group: "Movies", language: "Tamil", stbNumber: 922 },
  zeethiraihd: { channelId: 3051, cleanName: "Zee Thirai HD", group: "Movies", language: "Tamil", stbNumber: 923 },
  zeesarthak: { channelId: 722, cleanName: "Zee Sarthak", group: "Entertainment", language: "Odia" },
  zeebanglasonar: { channelId: 3476, cleanName: "Zee Bangla Sonar", group: "Entertainment", language: "Bengali" },

  // Star Sports Channels
  starsportsselect1hd: { channelId: 460, cleanName: "Star Sports Select 1 HD", group: "Sports", language: "English", stbNumber: 410 },
  starsportsselect1: { channelId: 1123, cleanName: "Star Sports Select 1", group: "Sports", language: "English", stbNumber: 409 },
  starsportsselect2hd: { channelId: 461, cleanName: "Star Sports Select 2 HD", group: "Sports", language: "English", stbNumber: 412 },
  starsportsselect2: { channelId: 1114, cleanName: "Star Sports Select 2", group: "Sports", language: "English", stbNumber: 411 },
  starsports1hd: { channelId: 1106, cleanName: "Star Sports 1 HD", group: "Sports", language: "English", stbNumber: 402 },
  starsports1: { channelId: 1142, cleanName: "Star Sports 1", group: "Sports", language: "English", stbNumber: 401 },
  starsports1hindihd: { channelId: 1108, cleanName: "Star Sports 1 Hindi HD", group: "Sports", language: "Hindi", stbNumber: 404 },
  starsports1hindi: { channelId: 362, cleanName: "Star Sports 1 Hindi", group: "Sports", language: "Hindi", stbNumber: 403 },
  starsports2hd: { channelId: 1109, cleanName: "Star Sports 2 HD", group: "Sports", language: "English", stbNumber: 406 },
  starsports2: { channelId: 1141, cleanName: "Star Sports 2", group: "Sports", language: "English", stbNumber: 405 },
  starsports2hindihd: { channelId: 1984, cleanName: "Star Sports 2 Hindi HD", group: "Sports", language: "Hindi" },
  starsports2hindi: { channelId: 1985, cleanName: "Star Sports 2 Hindi", group: "Sports", language: "Hindi" },
  starsports3: { channelId: 1389, cleanName: "Star Sports 3", group: "Sports", language: "Hindi", stbNumber: 407 },
  starsportskhel: { channelId: 1998, cleanName: "Star Sports Khel", group: "Sports", language: "Hindi" },
  starsports1tamilhd: { channelId: 3277, cleanName: "Star Sports 1 Tamil HD", group: "Sports", language: "Tamil" },
  starsports1tamil: { channelId: 1124, cleanName: "Star Sports 1 Tamil", group: "Sports", language: "Tamil", stbNumber: 413 },
  starsports1teluguhd: { channelId: 3278, cleanName: "Star Sports 1 Telugu HD", group: "Sports", language: "Telugu" },
  starsports1telugu: { channelId: 1651, cleanName: "Star Sports 1 Telugu", group: "Sports", language: "Telugu", stbNumber: 414 },
  starsports1kannada: { channelId: 1650, cleanName: "Star Sports 1 Kannada", group: "Sports", language: "Kannada", stbNumber: 415 },
  starsports2kannada: { channelId: 1122, cleanName: "Star Sports 2 Kannada", group: "Sports", language: "Kannada" },
  starsports2tamilhd: { channelId: 3273, cleanName: "Star Sports 2 Tamil HD", group: "Sports", language: "Tamil" },
  starsports2tamil: { channelId: 2853, cleanName: "Star Sports 2 Tamil", group: "Sports", language: "Tamil" },
  starsports2teluguhd: { channelId: 3274, cleanName: "Star Sports 2 Telugu HD", group: "Sports", language: "Telugu" },
  starsports2telugu: { channelId: 2852, cleanName: "Star Sports 2 Telugu", group: "Sports", language: "Telugu" },

  // Sony Sports Channels
  sonysportsten1hd: { channelId: 162, cleanName: "Sony Sports Ten 1 HD", group: "Sports", language: "English", stbNumber: 422, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_HD.png" },
  sonyten1hd: { channelId: 162, cleanName: "Sony Sports Ten 1 HD", group: "Sports", language: "English", stbNumber: 422, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_HD.png" },
  ten1hd: { channelId: 162, cleanName: "Sony Sports Ten 1 HD", group: "Sports", language: "English", stbNumber: 422, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_HD.png" },

  sonysportsten1: { channelId: 514, cleanName: "Sony Sports Ten 1", group: "Sports", language: "English", stbNumber: 421, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_1.png" },
  sonyten1: { channelId: 514, cleanName: "Sony Sports Ten 1", group: "Sports", language: "English", stbNumber: 421, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_1.png" },
  ten1sd: { channelId: 514, cleanName: "Sony Sports Ten 1", group: "Sports", language: "English", stbNumber: 421, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_1.png" },
  ten1: { channelId: 514, cleanName: "Sony Sports Ten 1", group: "Sports", language: "English", stbNumber: 421, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_1.png" },

  sonysportsten2hd: { channelId: 891, cleanName: "Sony Sports Ten 2 HD", group: "Sports", language: "English", stbNumber: 424, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten2_HD.png" },
  sonyten2hd: { channelId: 891, cleanName: "Sony Sports Ten 2 HD", group: "Sports", language: "English", stbNumber: 424, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten2_HD.png" },
  ten2hd: { channelId: 891, cleanName: "Sony Sports Ten 2 HD", group: "Sports", language: "English", stbNumber: 424, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten2_HD.png" },

  sonysportsten2: { channelId: 523, cleanName: "Sony Sports Ten 2", group: "Sports", language: "English", stbNumber: 423, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_2.png" },
  sonyten2: { channelId: 523, cleanName: "Sony Sports Ten 2", group: "Sports", language: "English", stbNumber: 423, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_2.png" },
  ten2sd: { channelId: 523, cleanName: "Sony Sports Ten 2", group: "Sports", language: "English", stbNumber: 423, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_2.png" },
  ten2: { channelId: 523, cleanName: "Sony Sports Ten 2", group: "Sports", language: "English", stbNumber: 423, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_2.png" },

  sonysportsten3hd: { channelId: 892, cleanName: "Sony Sports Ten 3 HD", group: "Sports", language: "Hindi", stbNumber: 426, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten3_HD.png" },
  sonyten3hd: { channelId: 892, cleanName: "Sony Sports Ten 3 HD", group: "Sports", language: "Hindi", stbNumber: 426, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten3_HD.png" },
  ten3hd: { channelId: 892, cleanName: "Sony Sports Ten 3 HD", group: "Sports", language: "Hindi", stbNumber: 426, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten3_HD.png" },

  sonysportsten3: { channelId: 524, cleanName: "Sony Sports Ten 3", group: "Sports", language: "Hindi", stbNumber: 425, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_3.png" },
  sonyten3: { channelId: 524, cleanName: "Sony Sports Ten 3", group: "Sports", language: "Hindi", stbNumber: 425, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_3.png" },
  ten3sd: { channelId: 524, cleanName: "Sony Sports Ten 3", group: "Sports", language: "Hindi", stbNumber: 425, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_3.png" },
  ten3: { channelId: 524, cleanName: "Sony Sports Ten 3", group: "Sports", language: "Hindi", stbNumber: 425, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_3.png" },

  sonysportsten4hd: { channelId: 1772, cleanName: "Sony Sports Ten 4 HD", group: "Sports", language: "Tamil", stbNumber: 428, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },
  sonyten4hd: { channelId: 1772, cleanName: "Sony Sports Ten 4 HD", group: "Sports", language: "Tamil", stbNumber: 428, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },
  ten4hd: { channelId: 1772, cleanName: "Sony Sports Ten 4 HD", group: "Sports", language: "Tamil", stbNumber: 428, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },

  sonysportsten4: { channelId: 1774, cleanName: "Sony Sports Ten 4", group: "Sports", language: "Tamil", stbNumber: 427, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },
  sonyten4: { channelId: 1774, cleanName: "Sony Sports Ten 4", group: "Sports", language: "Tamil", stbNumber: 427, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },
  ten4sd: { channelId: 1774, cleanName: "Sony Sports Ten 4", group: "Sports", language: "Tamil", stbNumber: 427, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },
  ten4: { channelId: 1774, cleanName: "Sony Sports Ten 4", group: "Sports", language: "Tamil", stbNumber: 427, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" },

  sonysportsten5hd: { channelId: 155, cleanName: "Sony Sports Ten 5 HD", group: "Sports", language: "English", stbNumber: 430, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Six_HD.png" },
  sonyten5hd: { channelId: 155, cleanName: "Sony Sports Ten 5 HD", group: "Sports", language: "English", stbNumber: 430, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Six_HD.png" },
  sonysixhd: { channelId: 155, cleanName: "Sony Sports Ten 5 HD", group: "Sports", language: "English", stbNumber: 430, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Six_HD.png" },
  ten5hd: { channelId: 155, cleanName: "Sony Sports Ten 5 HD", group: "Sports", language: "English", stbNumber: 430, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Six_HD.png" },

  sonysportsten5: { channelId: 525, cleanName: "Sony Sports Ten 5", group: "Sports", language: "English", stbNumber: 429, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" },
  sonyten5: { channelId: 525, cleanName: "Sony Sports Ten 5", group: "Sports", language: "English", stbNumber: 429, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" },
  sonysix: { channelId: 525, cleanName: "Sony Sports Ten 5", group: "Sports", language: "English", stbNumber: 429, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" },
  sonysixsd: { channelId: 525, cleanName: "Sony Sports Ten 5", group: "Sports", language: "English", stbNumber: 429, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" },
  ten5: { channelId: 525, cleanName: "Sony Sports Ten 5", group: "Sports", language: "English", stbNumber: 429, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" },

  ddsports: { channelId: 204, cleanName: "DD Sports", group: "Sports", language: "Hindi", stbNumber: 400, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/DD_Sports.png" },

  // Sony Entertainment & Movies
  sethd: { channelId: 291, cleanName: "SET HD", group: "Entertainment", language: "Hindi", stbNumber: 108, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_HD.png" },
  set: { channelId: 1396, cleanName: "SET", group: "Entertainment", language: "Hindi", stbNumber: 107, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SD.png" },
  setsd: { channelId: 1396, cleanName: "SET", group: "Entertainment", language: "Hindi", stbNumber: 107, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SD.png" },

  sonysabhd: { channelId: 471, cleanName: "Sony SAB HD", group: "Entertainment", language: "Hindi", stbNumber: 114, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonySAB.png" },
  sabhd: { channelId: 471, cleanName: "Sony SAB HD", group: "Entertainment", language: "Hindi", stbNumber: 114, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonySAB.png" },
  sonysab: { channelId: 154, cleanName: "Sony SAB", group: "Entertainment", language: "Hindi", stbNumber: 113, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SAB.png" },
  sab: { channelId: 154, cleanName: "Sony SAB", group: "Entertainment", language: "Hindi", stbNumber: 113, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SAB.png" },
  sabsd: { channelId: 154, cleanName: "Sony SAB", group: "Entertainment", language: "Hindi", stbNumber: 113, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SAB.png" },

  sonypal: { channelId: 474, cleanName: "Sony Pal", group: "Entertainment", language: "Hindi", stbNumber: 116, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPAL.png" },
  sonypalsd: { channelId: 474, cleanName: "Sony Pal", group: "Entertainment", language: "Hindi", stbNumber: 116, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPAL.png" },

  sonyaath: { channelId: 697, cleanName: "Sony Aath", group: "Entertainment", language: "Bengali", stbNumber: 824, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyAATH.png" },
  sonyaathsd: { channelId: 697, cleanName: "Sony Aath", group: "Entertainment", language: "Bengali", stbNumber: 824, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyAATH.png" },

  sonymarathi: { channelId: 1146, cleanName: "Sony Marathi", group: "Entertainment", language: "Marathi", stbNumber: 859, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMarathi.png" },
  sonymarathisd: { channelId: 1146, cleanName: "Sony Marathi", group: "Entertainment", language: "Marathi", stbNumber: 859, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMarathi.png" },

  sonymaxhd: { channelId: 476, cleanName: "Sony MAX HD", group: "Movies", language: "Hindi", stbNumber: 202, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMAX.png" },
  sonymax: { channelId: 289, cleanName: "Sony MAX", group: "Movies", language: "Hindi", stbNumber: 201, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Max_SD.png" },
  sonymaxsd: { channelId: 289, cleanName: "Sony MAX", group: "Movies", language: "Hindi", stbNumber: 201, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Max_SD.png" },
  sonymax2: { channelId: 483, cleanName: "Sony MAX 2", group: "Movies", language: "Hindi", stbNumber: 212, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMAX2.png" },
  max2: { channelId: 483, cleanName: "Sony MAX 2", group: "Movies", language: "Hindi", stbNumber: 212, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMAX2.png" },

  sonywah: { channelId: 1393, cleanName: "Sony WAH", group: "Movies", language: "Hindi", stbNumber: 214, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyWAH.png" },

  sonypixhd: { channelId: 762, cleanName: "Sony PIX HD", group: "Movies", language: "English", stbNumber: 252, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPIX.png" },
  pixhd: { channelId: 762, cleanName: "Sony PIX HD", group: "Movies", language: "English", stbNumber: 252, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPIX.png" },

  sonybbcearthhd: { channelId: 852, cleanName: "Sony BBC Earth HD", group: "Infotainment", language: "English", stbNumber: 752, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyBBCEarthEng.png" },
  bbcearthhd: { channelId: 852, cleanName: "Sony BBC Earth HD", group: "Infotainment", language: "English", stbNumber: 752, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyBBCEarthEng.png" },

  sonyyay: { channelId: 872, cleanName: "Sony Yay", group: "Kids", language: "Hindi", stbNumber: 654, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyYAYHin.png" },
  sonyyaysd: { channelId: 872, cleanName: "Sony Yay", group: "Kids", language: "Hindi", stbNumber: 654, logoUrl: "https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyYAYHin.png" },
};

export const EMBEDDED_SONY_M3U = `#EXTM3U

#EXTINF:-1 tvg-id="sony-ten-1-hd" tvg-name="Sony Sports Ten 1 HD" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_HD.png" tvg-language="English",Sony Sports Ten 1 HD
https://sliv.tgaadi.workers.dev/ten1hd.m3u8

#EXTINF:-1 tvg-id="sony-ten-1" tvg-name="Sony Sports Ten 1" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_1.png" tvg-language="English",Sony Sports Ten 1
https://sliv.tgaadi.workers.dev/ten1sd.m3u8

#EXTINF:-1 tvg-id="sony-ten-2-hd" tvg-name="Sony Sports Ten 2 HD" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten2_HD.png" tvg-language="English",Sony Sports Ten 2 HD
https://sliv.tgaadi.workers.dev/ten2hd.m3u8

#EXTINF:-1 tvg-id="sony-ten-2" tvg-name="Sony Sports Ten 2" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_2.png" tvg-language="English",Sony Sports Ten 2
https://sliv.tgaadi.workers.dev/ten2sd.m3u8

#EXTINF:-1 tvg-id="sony-ten-3-hd" tvg-name="Sony Sports Ten 3 HD" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten3_HD.png" tvg-language="Hindi",Sony Sports Ten 3 HD
https://sliv.tgaadi.workers.dev/ten3hd.m3u8

#EXTINF:-1 tvg-id="sony-ten-3" tvg-name="Sony Sports Ten 3" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_3.png" tvg-language="Hindi",Sony Sports Ten 3
https://sliv.tgaadi.workers.dev/ten3sd.m3u8

#EXTINF:-1 tvg-id="sony-ten-4-hd" tvg-name="Sony Sports Ten 4 HD" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" tvg-language="Tamil",Sony Sports Ten 4 HD
https://sliv.tgaadi.workers.dev/ten4hd.m3u8

#EXTINF:-1 tvg-id="sony-ten-4" tvg-name="Sony Sports Ten 4" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Ten_4_Tamil.png" tvg-language="Tamil",Sony Sports Ten 4
https://sliv.tgaadi.workers.dev/ten4sd.m3u8

#EXTINF:-1 tvg-id="sony-six-hd" tvg-name="Sony Sports Ten 5 HD" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Six_HD.png" tvg-language="English",Sony Sports Ten 5 HD
https://sliv.tgaadi.workers.dev/sonysixhd.m3u8

#EXTINF:-1 tvg-id="sony-six" tvg-name="Sony Sports Ten 5" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Six_SD.png" tvg-language="English",Sony Sports Ten 5
https://sliv.tgaadi.workers.dev/sonysixsd.m3u8

#EXTINF:-1 tvg-id="dd-sports" tvg-name="DD Sports" group-title="Sports" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/DD_Sports.png" tvg-language="Hindi",DD Sports
https://d3qs3d2rkhfqrt.cloudfront.net/out/v1/b17adfe543354fdd8d189b110617cddd/index.m3u8

#EXTINF:-1 tvg-id="sony-hd" tvg-name="SET HD" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_HD.png" tvg-language="Hindi",SET HD
https://sliv.tgaadi.workers.dev/sethd.m3u8

#EXTINF:-1 tvg-id="set-sd" tvg-name="SET" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SD.png" tvg-language="Hindi",SET
https://sliv.tgaadi.workers.dev/setsd.m3u8

#EXTINF:-1 tvg-id="sony-sab-hd" tvg-name="Sony SAB HD" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonySAB.png" tvg-language="Hindi",Sony SAB HD
https://sliv.tgaadi.workers.dev/sabhd.m3u8

#EXTINF:-1 tvg-id="sony-sab" tvg-name="Sony SAB" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_SAB.png" tvg-language="Hindi",Sony SAB
https://sliv.tgaadi.workers.dev/sabsd.m3u8

#EXTINF:-1 tvg-id="sony-pal" tvg-name="Sony Pal" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPAL.png" tvg-language="Hindi",Sony Pal
https://sliv.tgaadi.workers.dev/sonypalsd.m3u8

#EXTINF:-1 tvg-id="sony-aath" tvg-name="Sony Aath" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyAATH.png" tvg-language="Bengali",Sony Aath
https://sliv.tgaadi.workers.dev/sonyaathsd.m3u8

#EXTINF:-1 tvg-id="sony-yay" tvg-name="Sony Yay" group-title="Kids" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyYAYHin.png" tvg-language="Hindi",Sony Yay
https://sliv.tgaadi.workers.dev/sonyyaysd.m3u8

#EXTINF:-1 tvg-id="sony-max-hd" tvg-name="Sony MAX HD" group-title="Movies" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMAX.png" tvg-language="Hindi",Sony MAX HD
https://sliv.tgaadi.workers.dev/sonymaxhd.m3u8

#EXTINF:-1 tvg-id="sony-max" tvg-name="Sony MAX" group-title="Movies" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/Sony_Max_SD.png" tvg-language="Hindi",Sony MAX
https://sliv.tgaadi.workers.dev/sonymaxsd.m3u8

#EXTINF:-1 tvg-id="sony-max-2" tvg-name="Sony MAX 2" group-title="Movies" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMAX2.png" tvg-language="Hindi",Sony MAX 2
https://sliv.tgaadi.workers.dev/max2.m3u8

#EXTINF:-1 tvg-id="sony-wah" tvg-name="Sony WAH" group-title="Movies" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyWAH.png" tvg-language="Hindi",Sony WAH
https://sliv.tgaadi.workers.dev/sonywah.m3u8

#EXTINF:-1 tvg-id="sony-pix-hd" tvg-name="Sony PIX HD" group-title="Movies" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyPIX.png" tvg-language="English",Sony PIX HD
https://sliv.tgaadi.workers.dev/pixhd.m3u8

#EXTINF:-1 tvg-id="sony-bbc-earth-hd" tvg-name="Sony BBC Earth HD" group-title="Infotainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyBBCEarthEng.png" tvg-language="English",Sony BBC Earth HD
https://sliv.tgaadi.workers.dev/sonybbcearthhd.m3u8

#EXTINF:-1 tvg-id="sony-marathi" tvg-name="Sony Marathi" group-title="Entertainment" tvg-logo="https://jiotv.catchup.cdn.jio.com/dare_images/images/SonyMarathi.png" tvg-language="Marathi",Sony Marathi
https://sliv.tgaadi.workers.dev/sonymarathi.m3u8`;

export const EMBEDDED_ZEE_M3U = `#EXTM3U

#EXTINF:-1 tvg-name="Zee TV HD" tvg-logo="https://img.media.jio.com/tvpimages/66/3/300378_1753869902174_l_medium.jpg" group-title="Entertainment", Zee TV HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=7b3d2290787255ac9cdaf43ae31eacce:d0edfa8ebd655926c5e2932d8c59b3d1,24a0c2ce46925d59a5d077532901d775:68c268bda3c33d677db5b77ae8104d09,ef68d6487db25f0fbb08dfd653512fde:c03242e3834dadbb79ccc1cad9afa94d,a03b708ddf985f6eb6513ac0293246a9:e2b653d57ea9684d8e5b2a035105f0af,b553a92b758259b88f48ad521f41cb54:5cb71d334e2f8600addd230370af0e8f
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642019~exp=1791663619~acl=/bpk-tv/ZeeTVHD_BTS/WDVLive/*~hmac=461137246d43be9e977808ff511fb441bfe9aa302be22d9e886080108edc90bf
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeTVHD_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Zee Cinema HD" tvg-logo="https://img.media.jio.com/tvpimages/76/6/300330_1768289569650_l_medium.jpg" group-title="Movies", Zee Cinema HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=27eb79e6c8ef594ea8508011b606bb02:1dd808f8b8e367dd9205128bc0865dee,2f73fd6fc33055f0931e6b52989a968b:67821d540d498438c3c84e13b8971f77,eaf2c59f5bad5ce293838b116585174c:a85d1ce160047f14bfb2b93a1ef23859,70df41ef3a3654d7b1cb13fbb2430480:dd83f24ebf2fb5ef5aafb075b9451d44,ae9a750f39ee523c88f71c47872029ce:ce973e45f923884cce42020da0fb6398
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642019~exp=1791663619~acl=/bpk-tv/ZeeCinemaHD_BTS/WDVLive/*~hmac=7641963a5cb354e76e636474ac69d315c6227f2e63b81d1be3d8e16d40532ab6
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeCinemaHD_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Zee Talkies" tvg-logo="https://img.media.jio.com/tvpimages/1/19/300351_1765975816671_l_medium.jpg" group-title="Movies", Zee Talkies
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=b495c6bba74d52039b0d310ef2bc9cc2:8672293f4472f01fdf74660e2e0fd602,d017974d08965ef19ddb80da7bbd9678:14cc669c720dca403ec5566fc97dbff8,ca5d6e1f882750ec8ec4ae5072acd431:d41408529436e60492dde72f0ef493e5,15fd29096c4f52a4b546cc2558a6c1d8:a8f9efa6a718abc90da7eb6d039ab688,dca1d44892b452a7a1121842007ef3b4:c0709e63f9ed2eb851f7a325c7e65b3e
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642019~exp=1791663619~acl=/bpk-tv/ZeeTalkies_BTS/WDVLive/*~hmac=225888b9717cd2bae6b9af04f4b76064a712cbebc614cedd5b0995aa844c6e49
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeTalkies_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="And Pictures HD" tvg-logo="https://img.media.jio.com/tvpimages/57/85/300328_1768298228357_l_medium.jpg" group-title="Movies",And Pictures HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=44fe94d36c805cb19068afa8afefa67d:807af52ba671f10c1127cf7901b16b0a,f46e0d24d4e15eb99dd8739315be218b:6fe0210a22a92a893c55253163151245,e043d52515415ade82356a6546fb99c6:68062e7cb45e88955d64f87f110f0047,22b6b02b053d5271a874fc37b8b62f5c:b74cff91d1091c9968c61ea4c8cb8a3b,b4c6014d89505062bc35dee0ed519bed:2eac17b4204a2fa7a0f67ce63288fafe
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642019~exp=1791663619~acl=/bpk-tv/AndPicturesHD_BTS/WDVLive/*~hmac=4fa42f79a92d19fb2210d2ebca7878bc7b461a9b8cb0163e2b6812aae8dc88f3
https://jiotvpllive.cdn.jio.com/bpk-tv/AndPicturesHD_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Zee Yuva" tvg-logo="https://img.media.jio.com/tvpimages/98/27/300397_1768297472629_l_medium.jpg" group-title="Entertainment", Zee Yuva
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=435d7c3cd9535c87ad612c8fe53c0cd5:1fc01b04272f1ce5b34c000a76e3d55f,f3e22d881aa15d5abac70a5be03a7871:e726ddbd2a68d69786c9152a980e2c6e,5f07d81924f55764bc0b41dc25c8d9b3:48a98029a679e11b7298851f22a68df5,7618430c78b65af78ae375abee12bc9a:62a46a590863081ab0cebbb7e3cc3b2c,a876f23f16825ffbb0b676266e7564f1:16a8c30908b228a05123cf2ec6f97485
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642020~exp=1791663620~acl=/bpk-tv/ZeeYuva_BTS/WDVLive/*~hmac=e8bc44f6ea01220f4c818e12f2481d8eedf143369d56dc6888c11cef75c818a4
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeYuva_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Zee 24 Taas" tvg-logo="https://img.media.jio.com/tvpimages/9/84/301342_1753198923876_l_medium.jpg" group-title="News", Zee 24 Taas
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=e4a7458e3e02550082e97464f0d17937:cf3a9e59be0272d4dd2d63b7d75417ed,1ade9ab20c735684acfa38dacdfcb8c5:0650c82cfb1d4b56a90ae1f095e21159,ce7c15405b49552096c7e07a0d84cb98:ee9a3b8192d3dc42aff1c04a0e5fe12a,c038f68733de51ee8b505ae27b1a9c35:c6c46c4633eb8d281955b871a77aada1,ad96961254c85ef98521840d25f3386d:2f697b8ca2d2b48c34294ee843c0d5ca
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791642020~exp=1791663620~acl=/bpk-tv/Zee_24_Taas_BTS/WDVLive/*~hmac=504b87e48ad225e3cc0b25d3a589d4e1c0fac2448dfb9206e0767518b08c9062
https://jiotvpllive.cdn.jio.com/bpk-tv/Zee_24_Taas_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Zee Thirai HD" tvg-logo="https://img.media.jio.com/tvpimages/59/93/304103_1768465079003_l_medium.jpg" group-title="Movies", Zee Thirai HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=58d0716748ee52f4a55cf7baa6e072bb:8fc185a1015f026fec82236bb0e096f4,88aaf3c74a8258ce8c75c74d259e9d95:12c0cc0b355a86ff3e942123284b94fa,7ddfa2e971cd5ebf8d5337f404ed2878:49d966969a62e77d4ff1004772988b61,c87a82b43b1e5902829e408335628cd4:7b858623533c561989358530c6ad7af7,c2d762acbea256c0bd67b92d59f69757:46c59697457af3a687426a4691393774
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791720053~exp=1791741653~acl=/bpk-tv/ZeeThiraiHD_BTS/WDVLive/*~hmac=4e83653467809f61fdbe8afb0ebf42191e45a361f3d88d8ac0adc5cf1ff4385c
https://jiotvpllive.cdn.jio.com/bpk-tv/ZeeThiraiHD_BTS/WDVLive/index.mpd`;

export const EMBEDDED_SPORTS_M3U = `#EXTM3U

#EXTINF:-1 tvg-name="Star Sports 1 Hindi" tvg-logo="https://img.media.jio.com/tvpimages/13/81/302112_1753186300125_l_medium.jpg" group-title="Sports", Star Sports 1 Hindi
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=30039b6e2c545c01aa84e649875c4977:7aa610c68000fe9ed97851d40a52abff,c2f0a204c6c353428954740d05d73c3d:6543b1984330109886d2864d06096590,a9cb8b39035a5393a4450f56c35b15a2:96f3585aab24109d64b74e9f0c6a5ed3,6a28a05d0f9a5e09987e4267eab5a947:38d9de645400fe2df985177aafb6a248,187e53dccc7c50f5b43306635bc93adb:72f9a4a4ff898de730991ae465d06388
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738628~exp=1791760228~acl=/bpk-tv/Star_Sports_1_Hindi_BTS/WDVLive/*~hmac=e19d995d82db073eed325dcf564941459053b26282c96d4e11714918aa76501a
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_1_Hindi_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports Select 2 HD" tvg-logo="https://img.media.jio.com/tvpimages/98/79/302114_1763719749756_l_medium.jpg" group-title="Sports", Star Sports Select 2 HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=6017d0514d425fa38f6e80ba6dcc852f:0018944b00adf2078f62386f30c68b74,635c740da1cc6d220e356a9b32388a34:0a6c7162aa9174ca4f48914924313465,26a953325a18595be75d2a9655a12afa:44d33860be354f77554aa422fd6d44dd,3db73fcd1d50da37cf7519f663d6bc07:80ba58c928ced9f69d0546529a9a1672,573b359b03bcbde109a9b239cd4297cf:6491a65fe527e0919553e1d1abd75e7a,25fbb2a932b25e9aacae947b2f873d3c:ac6a6a416b9d26be6819e80c2fe5d39f,cb4b21e0cad15e00ba3819fb91660fec:fe6480d2894746ba5799a3c2847e5589,2c443dffefb256a5b7a1364cc4af3529:1d78f35200eb5977a95de669788cf128,928d9058c0a8550fb6ba315124a76cd5:46811be73195049a23b731bd9344cad4,e5c47cf992a75f98b4e1a4d262de61e8:441f225881f816c6bedece0e86ef80e7
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738628~exp=1791760228~acl=/bpk-tv/Star_Sports_Select_HD_2_BTS/WDVLive/*~hmac=224ab3c06d81b2153a262d7eb7af7b5dbff10a9ae47582147f99ead21ef864ef
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_Select_HD_2_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports Select 1 HD" tvg-logo="https://img.media.jio.com/tvpimages/96/65/302113_1753203780129_l_medium.jpg" group-title="Sports", Star Sports Select 1 HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=8fc8499852ea5182b2a9307bd921cea1:c0ff2fbd59e26d6633f98af470c4d7b6,272c9b98274250f1b0bae9e19612275a:0fbbb12efcf16e2817b3c881847b2abf,fe38155e1cee53778db627b35bd2d20b:13d7c44c0e3fee8d9186a0491207629c,337fe34bbf2152c1bfe5ea8787072cd4:4efacd3a5af887dea393f0b957d266b6,cc04426ac28359a7b620934ddbbecb7c:0074c460557b1f21a60fa0aada550e3a
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738628~exp=1791760228~acl=/bpk-tv/Star_Sports_Select_HD_1_BTS/WDVLive/*~hmac=a51dca73f473287a3c77f0263bc152d9f64f6881b52d2af62efe573057f85483
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_Select_HD_1_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports 1 HD" tvg-logo="https://img.media.jio.com/tvpimages/76/32/301981_1749665662917_p.jpg" group-title="Sports", Star Sports 1 HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=45825561f4ef516691a9e16d1d35dd1d:3951fe7fbf4b0b33e6246fc401f76797,bf95222d9be85d85a91281e796e99481:bc932276031b3e63758cf67b147c3557,f217e9fe133e5b948c323abef1e39b47:63640dc4430d14003def0c97a2dbab4d,eda3132244745c10920b01536bc8a75b:2b5f8bdba279032943a040078bb22b35,06dd6287c4b956419d15d6c8e513aeed:a82d6b850b5c281c0054fc6d55e1c6ba
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738627~exp=1791760227~acl=/bpk-tv/Star_Sports_HD1_BTS/WDVLive/*~hmac=18d97a63bea741840880077342e7d864e4d10309c480e3f50a5ec1cb0cde9412
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_HD1_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports 1 Hindi HD" tvg-logo="https://img.media.jio.com/tvpimages/5/6/301982_1760005838319_l_medium.jpg" group-title="Sports", Star Sports 1 Hindi HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=a1ce6b9514f35174bda80ddd425bfd88:5c5e158724eced92f92ca8286fb28fd9,dd2fa604afc45e528f8a2283bf3cb628:bf01e6e8ff74797fb5215fead779e8b9,209975f6753d5de1ac26d604dace5313:1c54093eff75aeeccd30ebbc53c0e5a3,7bdccdb3dd015c37a0c3bd70675c8e4c:6f1b59376090d1f7ce33cbd264e87c36,11073b8f426e5092a2effada3bfaf721:5d1c59a8052956bd056810f260161e5f
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738627~exp=1791760227~acl=/bpk-tv/Star_Sports_HD1_Hindi_BTS/WDVLive/*~hmac=aed15d9188eb75cbc4d50346af1e9d7858ee3e1d341fdaa8779dc0263e88301d
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_HD1_Hindi_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports 2 HD" tvg-logo="https://img.media.jio.com/tvpimages/41/51/301983_1753189521352_l_medium.jpg" group-title="Sports", Star Sports 2 HD
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=b99144f27b865d6ba1007fead82b2783:b2f10f09a771327b9bc69484d78e4595,04204c98718a52bf9e88d5e676fd7a63:7eebb539b03f674a26e84ae096320c70,33fab6f82a59590eb875f949389e03a9:26eff9e972154e624faf259ae0ee78ec,a5ad7dec861451a49029044a3b9d30bb:eff028a1ed3253b6a68b6a9cb4f1a0e4,c1ea31b9099b5030b14b67b41dc547d2:db74fb55442bc9cf7e8e9f364b3fe37f
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738627~exp=1791760227~acl=/bpk-tv/Star_Sports_HD2_BTS/WDVLive/*~hmac=f31472dfab836085c9fb85fe9bf889c38877abb8c017560d3f3479ae730c70c7
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_HD2_BTS/WDVLive/index.mpd

#EXTINF:-1 tvg-name="Star Sports 1" tvg-logo="https://img.media.jio.com/tvpimages/56/92/302115_1753188404703_l_medium.jpg" group-title="Sports", Star Sports 1
#KODIPROP:inputstream=inputstream.adaptive
#KODIPROP:inputstream.adaptive.manifest_type=mpd
#KODIPROP:inputstream.adaptive.license_type=clearkey
#KODIPROP:inputstream.adaptive.license_key=a415207154a154e59d6259f6c436937c:56c3bac0e95368220dd75b6312a4458c,252c89dc4b3956a0bb92063740fdbf0a:7f78443c0d44e2ee4e1113bba3a32e25,dbd441bf8f33570f8b99188e6f0dace5:4b7bfd46ffe9c4787baf7693c4802fb7,741063a722dc579bbc83cf968442f0e7:be83cc5e2f9cd5b58620e8ffb1ad00ce,66b9f83c28505d10b0b7154624b91258:eef259ed3a060abbf9dd0bffcd917f35
#EXTVLCOPT:http-user-agent=@shoebbro
#EXTVLCOPT:http-referrer=https://www.jiotv.com/
#EXTVLCOPT:http-extra-headers=Origin: https://www.jiotv.com
#EXTVLCOPT:http-cookie=__hdnea__=st=1791738628~exp=1791760228~acl=/bpk-tv/Star_Sports_1_BTS/WDVLive/*~hmac=5ab8eed968ab791559d6fc98044dc870d532b1f710538760f8ab4abc33213c0f
https://jiotvpllive.cdn.jio.com/bpk-tv/Star_Sports_1_BTS/WDVLive/index.mpd`;

export const EMBEDDED_REGIONAL_M3U = `#EXTM3U

#EXTINF:-1 tvg-name="Asianet HD" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_HD.png" tvg-language="Malayalam",Asianet HD
https://da86m1sqpm3o0.cloudfront.net/28072023/smil:starasianet.smil/chunklist_b1928000.m3u8

#EXTINF:-1 tvg-name="Asianet" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Asianet.png" tvg-language="Malayalam",Asianet
https://fta.ektv.in/live/697/master.m3u8

#EXTINF:-1 tvg-name="Asianet Movies" group-title="Movies" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_Movies.png" tvg-language="Malayalam",Asianet Movies
https://da86m1sqpm3o0.cloudfront.net/28072023/smil:asianetmovies.smil/chunklist_b1928000.m3u8

#EXTINF:-1 tvg-name="Amrita TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Amrita_TV.png" tvg-language="Malayalam",Amrita TV
https://ddash74r36xqp.cloudfront.net/master.m3u8

#EXTINF:-1 tvg-name="DD Malayalam" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/DD_Malayalam.png" tvg-language="Malayalam",DD Malayalam
https://fta.ektv.in/live/680/master.m3u8

#EXTINF:-1 tvg-name="Kairali News" group-title="News" tvg-logo="https://dtil.tmsimg.com/assets/s143246_ld_h15_aa.png?lock=720x540" tvg-language="Malayalam",Kairali News
https://cdn.pishow.tv/ott/live/1469/master.m3u8

#EXTINF:-1 tvg-name="Jeevan TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Jeevan_TV.png" tvg-language="Malayalam",Jeevan TV
https://raw.githubusercontent.com/amazeyourself/adaptive-streams/refs/heads/main/streams/in/YuppTV/JeevanTV.m3u8

#EXTINF:-1 tvg-name="Kappa TV" group-title="Music" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Kappa_TV.png" tvg-language="Malayalam",Kappa TV
https://d1msejlow1t3l4.cloudfront.net/fta/kappatv/playlist.m3u8

#EXTINF:-1 tvg-name="Flowers TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s143065_ld_h15_aa.png?lock=720x540" tvg-language="Malayalam",Flowers TV
https://yuppmedtaorire.akamaized.net/v1/master/a0d007312bfd99c47f76b77ae26b1ccdaae76cb1/flowers_nim_https/050522/flowers/playlist.m3u8

#EXTINF:-1 tvg-name="Jaihind TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s143217_ld_h15_aa.png?lock=720x540" tvg-language="Malayalam",Jaihind TV
https://fta.ektv.in/live/700/master.m3u8

#EXTINF:-1 tvg-name="Darshana TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s142774_ld_h15_aa.png?lock=720x540" tvg-language="Malayalam",Darshana TV
https://cdn.pishow.tv/ott/live/1453/master.m3u8

#EXTINF:-1 tvg-name="Goodness TV" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Goodness_TV.png" tvg-language="Malayalam",Goodness TV
https://fta.ektv.in/live/704/master.m3u8

#EXTINF:-1 tvg-name="Mazhavil Manorama HD" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Mazhavil_Manorama_HD.png" tvg-language="Malayalam",Mazhavil Manorama HD
https://fta.ektv.in/live/245/master.m3u8

#EXTINF:-1 tvg-name="Mazhavil Manorama" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Mazhavil_Manorama.png" tvg-language="Malayalam",Mazhavil Manorama
https://d3qs3d2rkhfqrt.cloudfront.net/out/v1/ad6c59acd03b4b5a9928e32d7fee66db/index.m3u8

#EXTINF:-1 tvg-name="Manorama News" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Manorama_News.png" tvg-language="Malayalam",Manorama News
https://mmtvlive3.akamaized.net/v1/master/673630b269b766886555eebfddd4f27f3de3ab50/mmtvAdCampaign3/index.m3u8

#EXTINF:-1 tvg-name="Mathrubhumi News" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Mathrubhumi_News.png" tvg-language="Malayalam",Mathrubhumi News
https://dn5yap910rvbg.cloudfront.net/live/mbnews/master.m3u8

#EXTINF:-1 tvg-name="Asianet News" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Asianet_News.png" tvg-language="Malayalam",Asianet News
https://asianet-samsung.vgcdn.net/ptnr-monitoring/vglive-sk-906908/playlist.m3u8

#EXTINF:-1 tvg-name="24 News" group-title="News" tvg-logo="https://sund-images.sunnxt.com/202222/300x300_24News_202222_d63feca0-79ae-47ea-b75a-66c17d456f4c.png" tvg-language="Malayalam",24 News
https://segment.yuppcdn.net/110322/channel24/playlist.m3u8

#EXTINF:-1 tvg-name="News18 Kerala" group-title="News" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NEWS18_KERALA/images/LOGO_HD/image.png" tvg-language="Malayalam",News18 Kerala
https://n18syndication.akamaized.net/bpk-tv/News18_Kerala_NW18_MOB/output01/master.m3u8

#EXTINF:-1 tvg-name="Media One" group-title="News" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_MEDIA_ONE/images/LOGO_HD/image.png" tvg-language="Malayalam",Media One
https://cdn.pishow.tv/ott/live/1481/master.m3u8

#EXTINF:-1 tvg-name="Reporter TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Reporter_TV.png" tvg-language="Malayalam",Reporter TV
https://cdn.pishow.tv/ott/live/1510/master.m3u8

#EXTINF:-1 tvg-name="Janam TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Janam_TV.png" tvg-language="Malayalam",Janam TV
https://yuppmedtaorire.akamaized.net/v1/master/a0d007312bfd99c47f76b77ae26b1ccdaae76cb1/janamtv_nim_https/140622/janamtvdev/playlist.m3u8

#EXTINF:-1 tvg-name="News Malayalam 24x7" group-title="News" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NEWS_MALAYALAM_24X7/images/LOGO_HD/image.png" tvg-language="Malayalam",News Malayalam 24x7
https://vglivessai.akamaized.net/ptnr-lg/title-News_Malayalam_LGIndia/us/v1/master/611d79b11b77e2f571934fd80ca1413453772ac7/23b1b63f-0419-4eb7-8816-d502a77d3f50/index.m3u8

#EXTINF:-1 tvg-name="Kairali TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Kairali_TV.png" tvg-language="Malayalam",Kairali TV
https://mumt01.tangotv.in/O5aw8Zn3KAIRALI/index.m3u8

#EXTINF:-1 tvg-name="Kairali We" group-title="Movies" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_KAIRALI_WE/images/LOGO_HD/image.png" tvg-language="Malayalam",Kairali We
https://mumt01.tangotv.in/O5aw8Zn3WETV/index.m3u8

#EXTINF:-1 tvg-name="Asianet Cinema" group-title="Movies" tvg-logo="https://mena-img-cdn-lb.aws.playco.com/ev-livechannels-avod/AVODASIANETCINEMAY2025MML/AVODASIANETCINEMAY2025MML-title-logo-en.png" tvg-language="Malayalam",Asianet Cinema
https://b-tr1.planetcast.in/asianet/master.m3u8

#EXTINF:-1 tvg-name="Safari TV" group-title="Infotainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Safari_TV.png" tvg-language="Malayalam",Safari TV
https://fta.ektv.in/live/410/master.m3u8

#EXTINF:-1 tvg-name="Kite Victers" group-title="Education" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/KITE_Victers.png" tvg-language="Malayalam",Kite Victers
https://932y4x26ljv8-hls-live.5centscdn.com/victers/tv.stream/playlist.m3u8

#EXTINF:-1 tvg-name="Raj Musix Malayalam" group-title="Music" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_RAJ_MUSIX_MALAYALAM/images/LOGO_HD/image.png" tvg-language="Malayalam",Raj Musix Malayalam
https://cdn.pishow.tv/ott/live/1073/master.m3u8

#EXTINF:-1 tvg-name="Raj News Malayalam" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Raj_News_Malayalam.png" tvg-language="Malayalam",Raj News Malayalam
https://mumt04.tangotv.in/m18aqlK4RAJNEWSMALAYALAM/index.m3u8

#EXTINF:-1 tvg-name="Kerala Vision" group-title="Entertainment" tvg-logo="https://i.imgur.com/SWNjyyp.png" tvg-language="Malayalam",Kerala Vision
https://cdn.pishow.tv/ott/live/243/master.m3u8

#EXTINF:-1 tvg-name="Shekinah TV" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Shekinah.png" tvg-language="Malayalam",Shekinah TV
https://cdn.pishow.tv/ott/live/447/master.m3u8

#EXTINF:-1 tvg-name="Shalom TV" group-title="Religious" tvg-logo="https://dtil.tmsimg.com/assets/s143774_ld_h15_aa.png?lock=720x540" tvg-language="Malayalam",Shalom TV
https://d2c4zqo2rb5uf1.cloudfront.net/master.m3u8

#EXTINF:-1 tvg-name="Harvest TV" group-title="Religious" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_HARVEST_TV_24X7/images/LOGO_HD/image.png" tvg-language="Malayalam",Harvest TV
https://7mbd4ogkr3gx-hls-live.wmncdn.net/harvesttvlive1/bbb19eae240ec100af921d511efc86a0.sdp/index.m3u8

#EXTINF:-1 tvg-name="Kaumudy TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Kaumudy_TV.png" tvg-language="Malayalam",Kaumudy TV
https://cdn.pishow.tv/ott/live/1237/master.m3u8

#EXTINF:-1 tvg-name="Big TV 24x7" group-title="News" tvg-logo="https://i.postimg.cc/rpHrRxR5/big_tv_malayalam.png" tvg-language="Malayalam",Big TV 24x7
https://stream.ottlive.co.in/bigtvmalayalam/index.m3u8

#EXTINF:-1 tvg-name="Pulari TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/v5urG30.png" tvg-language="Malayalam",Pulari TV
https://mumbai-edge.smartplaytv.in/PulariTV/index.m3u8

#EXTINF:-1 tvg-name="Anand TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/5VOPFzs.png" tvg-language="Malayalam",Anand TV
https://live-anandtv.anandmedia.net/anandtvapp/anandtv/index.m3u8

#EXTINF:-1 tvg-name="Real News Kerala" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Real_News_Kerala.png" tvg-language="Malayalam",Real News Kerala
https://bk7l298nyx53-hls-live.5centscdn.com/realnews/e7dee419f91aa9e65939d3677fb9c4f5.sdp/playlist.m3u8

#EXTINF:-1 tvg-name="Pravasi Channel" group-title="Entertainment" tvg-logo="https://i.imgur.com/1dHarb7.png" tvg-language="Malayalam",Pravasi Channel
https://m6gdavepdn93-hls-live.5centscdn.com/pravasi/d0dbe915091d400bd8ee7f27f0791303.sdp/playlist.m3u8

#EXTINF:-1 tvg-name="Kannur Vision" group-title="News" tvg-logo="https://i.imgur.com/FCXqPer.png" tvg-language="Malayalam",Kannur Vision
https://stream.logichost.in/kannurvision/live/playlist.m3u8

#EXTINF:-1 tvg-name="Wayanad Vision" group-title="Entertainment" tvg-logo="https://i.imgur.com/yF2C4Dt.png" tvg-language="Malayalam",Wayanad Vision
https://online.wayanadvision.in/hls/wayanadvision.m3u8

#EXTINF:-1 tvg-name="Wayanad Vision Movies" group-title="Movies" tvg-logo="https://play-lh.googleusercontent.com/UxJ6sG6LdpaAXZOvR8EJyYa9PVx3gZWzetMe6MKHeguGSyyDHBDzKX5gN6Z75cQCni609w3YyuLSlE5qWPhG-Q" tvg-language="Malayalam",Wayanad Vision Movies
https://online.wayanadvision.in/hls/wvmovies.m3u8

#EXTINF:-1 tvg-name="C Malayalam TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/rpg0bQA.png" tvg-language="Malayalam",C Malayalam TV
https://2-fss-2.streamhoster.com/pl_120/206508-3261972-1/playlist.m3u8

#EXTINF:-1 tvg-name="City Channel HD" group-title="Entertainment" tvg-logo="https://play-lh.googleusercontent.com/jVbypmZKBHnQD2xcN_p_6CitA-oxAzm_iU5HePN8mmAppOwH5BJaV5taGNdbsIpUyqM" tvg-language="Malayalam",City Channel HD
https://live.skystream.in/live/citytv2924/index.m3u8

#EXTINF:-1 tvg-name="South Vision" group-title="Entertainment" tvg-logo="https://play-lh.googleusercontent.com/R8Z8juih4xjZthHZeKnFqJTLFmf-GZfRLvcVHdeX7VNw568mvI6mES5LVbvTlPOSO8qoAjDE01fGy93XKkliyg=w512-h512" tvg-language="Malayalam",South Vision
https://live.skystream.in/live/southvsnklm/index.m3u8

#EXTINF:-1 tvg-name="VBC News" group-title="News" tvg-logo="https://i.imgur.com/SvXCjha.png" tvg-language="Malayalam",VBC News
https://live.skystream.in/live/vbcthdpza/index.m3u8

#EXTINF:-1 tvg-name="UTV HD 24x7" group-title="Entertainment" tvg-logo="https://i.ibb.co/BVR60w26/utv-hd-24x7.jpg" tvg-language="Malayalam",UTV HD 24x7
https://em4qj6nedyvg-hls-live.wmncdn.net/utv/ab2de115318ae40bdd434e193a2f2e7f.sdp/playlist.m3u8

#EXTINF:-1 tvg-name="Mediavision TV" group-title="Entertainment" tvg-logo="https://iptv.mediavisionlive.in/image/Media-Vision-TV.png" tvg-language="Malayalam",Mediavision TV
https://iptv.mediavisionlive.in/jalworld/mvtv/playlist.m3u8

#EXTINF:-1 tvg-name="Harvest TV Keralam" group-title="Religious" tvg-logo="https://i.imgur.com/1DyPuIt.png" tvg-language="Malayalam",Harvest TV Keralam
https://7mbd4ogkr3gx-hls-live.wmncdn.net/harvestenglish/d1796a22d24e8696c7d5d0b5c349fdd2.sdp/index.m3u8

#EXTINF:-1 tvg-name="City Vision Kannur" group-title="Entertainment" tvg-logo="https://play-lh.googleusercontent.com/eO1Si1pAb0f-4E5ZTHqOCvIrcVEtNBOgex-Y6lRQTYaV04mbjQpm4oJKmv42CIM5L12bdbmH6Voh7dXZk6ZW=w240-h480" tvg-language="Malayalam",City Vision Kannur
https://live.skystream.in/live/citykannurcity/index.m3u8

#EXTINF:-1 tvg-name="Drishya TV" group-title="Entertainment" tvg-logo="https://play-lh.googleusercontent.com/P1gCOSlZjwEzxi6wy4zcvqYwBf6SdTXiGhnuIAIW8lNu9Ka-v28vXz2vUFqwFXQH6mCeFkQdphJVjYK0Qj30hQ=w240-h480-rw" tvg-language="Malayalam",Drishya TV
https://live.skystream.in/live/drishya5060/index.m3u8

#EXTINF:-1 tvg-name="Wayanad Vision Plus" group-title="Entertainment" tvg-logo="https://i.ibb.co/zTZk83Z3/wayand-vision-plus.jpg" tvg-language="Malayalam",Wayanad Vision Plus
https://online.wayanadvision.in/hls/streaming1.m3u8

#EXTINF:-1 tvg-name="CCTV Kunnamkulam" group-title="Entertainment" tvg-logo="https://i.ibb.co/ndPywxZ/cctv-logo.jpg" tvg-language="Malayalam",CCTV Kunnamkulam
https://96vd9q4kyxq7-hls-live.5centscdn.com/livestream/f25aeb3e9210967d546a077de6e105e4.sdp/chunks.m3u8

#EXTINF:-1 tvg-name="ETV Telugu HD" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_HD.png" tvg-language="Telugu",ETV Telugu HD
https://d1qkhu31k9gfli.cloudfront.net/v1/a801314f85894ba289029d23aae579a7/airt16KSW.m3u8

#EXTINF:-1 tvg-name="ETV Plus HD" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Plus_HD.png" tvg-language="Telugu",ETV Plus HD
https://d1qqzrxc7kpb0u.cloudfront.net/v1/50e3ae620bd6496cb3ac4294c877c36a/airtTA6RA.m3u8

#EXTINF:-1 tvg-name="ETV Cinema HD" group-title="Movies" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Cinema_HD.png" tvg-language="Telugu",ETV Cinema HD
https://d1z9okhs5q5o80.cloudfront.net/e8903f8e970841deb594cc7c7f11bc8a/etv6N316.m3u8

#EXTINF:-1 tvg-name="ETV Andhra Pradesh" group-title="News" tvg-logo="https://dtil.tmsimg.com/assets/s143024_ld_h9_aa.png?lock=720x540" tvg-language="Telugu",ETV Andhra Pradesh
https://dydgqt7gwzwgp.cloudfront.net/v1/fbb2721f72d04c66a545fee9ca8c728c/airtFED4D.m3u8

#EXTINF:-1 tvg-name="ETV Telangana" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Telangana.png" tvg-language="Telugu",ETV Telangana
https://d2iclbsmm559pr.cloudfront.net/7dda7e8e5e4a49ff9ac6e6e78a5e6ae0/etv0NXKE.m3u8

#EXTINF:-1 tvg-name="ETV Life" group-title="Lifestyle" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Life.png" tvg-language="Telugu",ETV Life
https://d2dgecfolnmfcv.cloudfront.net/v1/master/9d43eacaed199f8d5883927e7aef514a8a08e108/ETV_LIFE_H264-5_cloud_in/index.m3u8

#EXTINF:-1 tvg-name="Aastha Telugu" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Aastha_Telugu.png" tvg-language="Telugu",Aastha Telugu
https://d3qs3d2rkhfqrt.cloudfront.net/out/v1/a3e6a5fec4354ec4ae0ca5ed539ff641/index.m3u8

#EXTINF:-1 tvg-name="DD Saptagiri" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/DD_Saptagiri.png" tvg-language="Telugu",DD Saptagiri
https://cdn.pishow.tv/ott/live/22/master.m3u8

#EXTINF:-1 tvg-name="DD Yadagiri" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/DD_Yadagiri.png" tvg-language="Telugu",DD Yadagiri
https://fta.ektv.in/live/678/master.m3u8

#EXTINF:-1 tvg-name="ABN Andhra Jyoti" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ABN.png" tvg-language="Telugu",ABN Andhra Jyoti
https://stream.ottlive.co.in/abnandhrajyothycdn/index.m3u8

#EXTINF:-1 tvg-name="10 TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/10_TV.png" tvg-language="Telugu",10 TV
https://mumbai-edge.smartplaytv.in/10TV/index.m3u8

#EXTINF:-1 tvg-name="Bhakthi TV" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Bhakti_TV.png" tvg-language="Telugu",Bhakthi TV
https://cdn.pishow.tv/ott/live/397/master.m3u8

#EXTINF:-1 tvg-name="BIG TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Big_TV.png" tvg-language="Telugu",BIG TV
https://stream.ottlive.co.in/bigtv/index.m3u8

#EXTINF:-1 tvg-name="ETV Cinema" group-title="Movies" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/ETV_Cinema.png" tvg-language="Telugu",ETV Cinema
https://yupplivegcpusa.yuppcdn.net/100823/smil:etvcinema.smil/playlist.m3u8?hdnts=st=1735898689~exp=1835898688~acl=*~hmac=f5fe24724fe05481e3841f9eb5ab8efdee0a3dd83645ae9dcf45703f525bab7b

#EXTINF:-1 tvg-name="Star Vijay" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Star_Vijay.png" tvg-language="Tamil",Star Vijay
https://da86m1sqpm3o0.cloudfront.net/28072023/smil:starvijayuk.smil/playlist.m3u8

#EXTINF:-1 tvg-name="Colors Tamil HD" group-title="Entertainment" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_COLORS_TAMIL/images/LOGO_HD/image.png" tvg-language="Tamil",Colors Tamil HD
https://da86m1sqpm3o0.cloudfront.net/28072023/smil:colorstamilhd11.smil/playlist.m3u8

#EXTINF:-1 tvg-name="Kalaignar TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Kalaignar_TV.png" tvg-language="Tamil",Kalaignar TV
https://segment.yuppcdn.net/240122/kalaignartv/playlist.m3u8

#EXTINF:-1 tvg-name="Kalaignar Seithigal" group-title="News" tvg-logo="https://dtil.tmsimg.com/assets/s143769_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Kalaignar Seithigal
https://raw.githubusercontent.com/amazeyourself/adaptive-streams/refs/heads/main/streams/in/YuppTV/KalaignarSeithigal.m3u8

#EXTINF:-1 tvg-name="Kalaignar Murasu" group-title="Movies" tvg-logo="https://dtil.tmsimg.com/assets/s143561_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Kalaignar Murasu
https://yuppmedtaorire.akamaized.net/v1/master/a0d007312bfd99c47f76b77ae26b1ccdaae76cb1/murasu_nim_https/050522/murasu/playlist.m3u8

#EXTINF:-1 tvg-name="Isai Aruvi" group-title="Music" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_ISAI_ARUVI/images/LOGO_HD/image.png" tvg-language="Tamil",Isai Aruvi
https://segment.yuppcdn.net/140622/isaiaruvi/playlist.m3u8

#EXTINF:-1 tvg-name="Sirippoli TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s143791_ld_h9_aa.png?lock=720x540" tvg-language="Tamil",Sirippoli TV
https://segment.yuppcdn.net/240122/siripoli/playlist.m3u8

#EXTINF:-1 tvg-name="Polimer TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Polimer_TV.png" tvg-language="Tamil",Polimer TV
https://raw.githubusercontent.com/amazeyourself/adaptive-streams/refs/heads/main/streams/in/YuppTV/PolimerTV.m3u8

#EXTINF:-1 tvg-name="Polimer News" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Polimer_News.png" tvg-language="Tamil",Polimer News
https://mumt05.tangotv.in/87NeALx2POLIMERNEWS/index.m3u8

#EXTINF:-1 tvg-name="Puthiya Thalaimurai" group-title="News" tvg-logo="https://d229kpbsb5jevy.cloudfront.net/yupptvnew/content/common/channel/logos/yattyv.png" tvg-language="Tamil",Puthiya Thalaimurai
https://segment.yuppcdn.net/240122/puthiya/playlist.m3u8

#EXTINF:-1 tvg-name="Thanthi TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Thanthi_TV.png" tvg-language="Tamil",Thanthi TV
https://streams.tangotv.in/THANTHITV/ORIGIN/index.m3u8

#EXTINF:-1 tvg-name="News 7 Tamil" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/News7_Tamil.png" tvg-language="Tamil",News 7 Tamil
https://cdn.pishow.tv/ott/live/1498/master.m3u8

#EXTINF:-1 tvg-name="News18 Tamil Nadu" group-title="News" tvg-logo="https://dtil.tmsimg.com/assets/s143619_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",News18 Tamil Nadu
https://n18syndication.akamaized.net/bpk-tv/News18_Tamil_Nadu_NW18_MOB/output01/master.m3u8

#EXTINF:-1 tvg-name="News Tamil 24x7" group-title="News" tvg-logo="https://dtil.tmsimg.com/assets/s143623_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",News Tamil 24x7
https://vglivessai.akamaized.net/ptnr-yupptv/title-News_Tamil/sg/v1/master/611d79b11b77e2f571934fd80ca1413453772ac7/bc657abd-5bf5-4526-9038-d42bbb9ca249/index.m3u8

#EXTINF:-1 tvg-name="DD Tamil HD" group-title="Entertainment" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_DD_TAMIL/images/LOGO_HD/image.png" tvg-language="Tamil",DD Tamil HD
https://cdn.pishow.tv/ott/live/1737/master.m3u8

#EXTINF:-1 tvg-name="DD Tamil" group-title="Entertainment" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_DD_TAMIL/images/LOGO_HD/image.png" tvg-language="Tamil",DD Tamil
https://fta.ektv.in/live/679/master.m3u8

#EXTINF:-1 tvg-name="Puthuyugam TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s143693_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Puthuyugam TV
https://mumt04.tangotv.in/m18aqlK4PUTHUYUGAMTV/index.m3u8

#EXTINF:-1 tvg-name="Raj TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Raj_TV.png" tvg-language="Tamil",Raj TV
https://livestream.rajtv.tv/hlslive/Admin/px08241087/live/RAJTV/master_1.m3u8

#EXTINF:-1 tvg-name="Raj Digital Plus" group-title="Movies" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_RAJ_DIGITAL_PLUS/images/LOGO_HD/image.png" tvg-language="Tamil",Raj Digital Plus
https://livestream.rajtv.tv/hlslive/Admin/px08241087/live/RajTV_Digital_plus/master_1.m3u8

#EXTINF:-1 tvg-name="Raj Musix Tamil" group-title="Music" tvg-logo="https://dtil.tmsimg.com/assets/s143707_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Raj Musix Tamil
https://livestream.rajtv.tv/hlslive/Admin/px08241087/live/Raj_Musix/master_1.m3u8

#EXTINF:-1 tvg-name="Makkal TV" group-title="Entertainment" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_MAKKAL_TV/images/LOGO_HD/image.png" tvg-language="Tamil",Makkal TV
https://5k8q87azdy4v-hls-live.wmncdn.net/MAKKAL/271ddf829afeece44d8732757fba1a66.sdp/playlist.m3u8

#EXTINF:-1 tvg-name="Malai Murasu TV" group-title="News" tvg-logo="https://i.imgur.com/OC5TQxp.png" tvg-language="Tamil",Malai Murasu TV
https://fta.ektv.in/live/690/master.m3u8

#EXTINF:-1 tvg-name="Vasanth TV" group-title="Entertainment" tvg-logo="https://dtil.tmsimg.com/assets/s144068_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Vasanth TV
https://fta.ektv.in/live/228/master.m3u8

#EXTINF:-1 tvg-name="Vendhar TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Vendhar_TV.png" tvg-language="Tamil",Vendhar TV
https://fta.ektv.in/live/223/master.m3u8

#EXTINF:-1 tvg-name="Chithiram TV" group-title="Kids" tvg-logo="https://i.imgur.com/xv9cWSh.png" tvg-language="Tamil",Chithiram TV
https://cdn.pishow.tv/ott/live/1243/master.m3u8

#EXTINF:-1 tvg-name="7S Music" group-title="Music" tvg-logo="https://i.imgur.com/zDiIhdN.png" tvg-language="Tamil",7S Music
https://cdn.pishow.tv/ott/live/1257/master.m3u8

#EXTINF:-1 tvg-name="Madhimugam TV" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Madhimugam_TV.png" tvg-language="Tamil",Madhimugam TV
https://fta.ektv.in/live/711/master.m3u8

#EXTINF:-1 tvg-name="Moon TV" group-title="News" tvg-logo="https://i.imgur.com/3l25EZI.png" tvg-language="Tamil",Moon TV
https://cdn.pishow.tv/ott/live/1121/master.m3u8

#EXTINF:-1 tvg-name="Velicham TV" group-title="News" tvg-logo="https://upload.wikimedia.org/wikipedia/en/e/e4/Logo_of_Velicham_TV.png" tvg-language="Tamil",Velicham TV
https://mumbai-edge.smartplaytv.in/Velichamtv/index.m3u8

#EXTINF:-1 tvg-name="Sankara TV" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Sri_Sankara.png" tvg-language="Tamil",Sankara TV
https://mumbai-edge.smartplaytv.in/SriSankara/index.m3u8

#EXTINF:-1 tvg-name="Madha TV" group-title="Religious" tvg-logo="https://dtil.tmsimg.com/assets/s143287_ld_h15_aa.png?lock=720x540" tvg-language="Tamil",Madha TV
https://cdn.pishow.tv/ott/live/1265/master.m3u8

#EXTINF:-1 tvg-name="Nambikkai TV" group-title="Religious" tvg-logo="https://xstreamcp-assets-msp.streamready.in/assets/LIVETV/LIVECHANNEL/LIVETV_LIVETVCHANNEL_NAMBIKKAI_TV/images/LOGO_HD/image.png" tvg-language="Tamil",Nambikkai TV
https://cdn.pishow.tv/ott/live/1389/master.m3u8

#EXTINF:-1 tvg-name="Angel TV" group-title="Religious" tvg-logo="https://i.imgur.com/qKLEGU7.png" tvg-language="Tamil",Angel TV
http://janya-digimix.akamaized.net/vglive-sk-394914/india/ngrp:angelindia_all/playlist.m3u8

#EXTINF:-1 tvg-name="Aastha Tamil" group-title="Religious" tvg-logo="https://i.imgur.com/YQK9ewf.png" tvg-language="Tamil",Aastha Tamil
https://aasthaott.akamaized.net/110923/smil:aasthatamil.smil/playlist.m3u8

#EXTINF:-1 tvg-name="Tamil Janam" group-title="News" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Janam_Tamil.png" tvg-language="Tamil",Tamil Janam
https://mumt01.tangotv.in/O5aw8Zn3JANAMTVTAMIL/index.m3u8

#EXTINF:-1 tvg-name="Tamilan TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/xdnNAJn.png" tvg-language="Tamil",Tamilan TV
https://mumt04.tangotv.in/m18aqlK4TAMILANTELEVISION/index.m3u8

#EXTINF:-1 tvg-name="IBC Tamil" group-title="Entertainment" tvg-logo="https://i.imgur.com/uVt9vBa.png" tvg-language="Tamil",IBC Tamil
https://ibc.massstream.net/IBC/index.m3u8

#EXTINF:-1 tvg-name="IBC Bakthi" group-title="Religious" tvg-logo="https://i.imgur.com/ZNEz5Wx.png" tvg-language="Tamil",IBC Bakthi
https://ibc.massstream.net/IBC2/index.m3u8

#EXTINF:-1 tvg-name="MK Six" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/MK_Six.png" tvg-language="Tamil",MK Six
https://mumt06.tangotv.in/qYyB8fXVMKSIX/index.m3u8

#EXTINF:-1 tvg-name="Vaanavil TV" group-title="Music" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/Vaanavil_TV.png" tvg-language="Tamil",Vaanavil TV
https://6n3yope4d9ok-hls-live.5centscdn.com/vaanavil/TV.stream/playlist.m3u8

#EXTINF:-1 tvg-name="Sana TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/CR7DGBv.png" tvg-language="Tamil",Sana TV
https://vglivessai.akamaized.net/us/v1/master/611d79b11b77e2f571934fd80ca1413453772ac7/b6d9e864-ec16-410a-804d-ccf8f720bfaa/index.m3u8

#EXTINF:-1 tvg-name="Sana Plus" group-title="Music" tvg-logo="https://i.imgur.com/N6tKUZv.png" tvg-language="Tamil",Sana Plus
https://mumbai-edge.smartplaytv.in/SanaPlusHD/index.m3u8

#EXTINF:-1 tvg-name="NH Tamil Gold" group-title="Movies" tvg-logo="https://tvpnlogopus.samsungcloud.tv/platform/image/sourcelogo/vc/00/02/34/IN400061DB_20260623T015348SQUARE.png" tvg-language="Tamil",NH Tamil Gold
https://d3arbp6l7f096k.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/pb-gv6wgpbb4mgwk/playlist.m3u8?ads.ads_cdn=cf&ads.app_domain=APP_DOMAIN&ads.cdn=cf

#EXTINF:-1 tvg-name="Dhool TV" group-title="Music" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/DhoolTV.png" tvg-language="Tamil",Dhool TV
https://d1msejlow1t3l4.cloudfront.net/fta/subhartitv/playlist.m3u8

#EXTINF:-1 tvg-name="Aaryaa TV" group-title="Music" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/aryatvtamil.png" tvg-language="Tamil",Aaryaa TV
https://stream.ottlive.co.in/aryatvtamil/index.m3u8

#EXTINF:-1 tvg-name="Ultimate TV" group-title="Music" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/utvtamil.png" tvg-language="Tamil",Ultimate TV
https://stream.ottlive.co.in/utvtamil/index.m3u8

#EXTINF:-1 tvg-name="Subin TV" group-title="Entertainment" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/subintvtamil.png" tvg-language="Tamil",Subin TV
https://stream.galaxyott.live/live/subintv/index.m3u8

#EXTINF:-1 tvg-name="Village TV" group-title="Religious" tvg-logo="https://jiotvimages.cdn.jio.com/dare_images/images/VillageTV.png" tvg-language="Tamil",Village TV
https://live.villagetv.net/villagetv/hd/index.m3u8

#EXTINF:-1 tvg-name="Aaseervatham TV" group-title="Religious" tvg-logo="https://i.imgur.com/GlfrYs7.png" tvg-language="Tamil",Aaseervatham TV
https://mumt04.tangotv.in/m18aqlK4AASEERVATHAMTV/index.m3u8

#EXTINF:-1 tvg-name="TamilVision TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/rntSEDZ.png" tvg-language="Tamil",TamilVision TV
https://live.cmr24.fm/TVI/HD/chunks.m3u8

#EXTINF:-1 tvg-name="Marutam TV" group-title="Entertainment" tvg-logo="https://i.imgur.com/cFNw4Af.png" tvg-language="Tamil",Marutam TV
https://mntv.livebox.co.in/mntvhls/live.m3u8

#EXTINF:-1 tvg-name="Life TV" group-title="Religious" tvg-logo="https://i.ibb.co/v1C0bdR/logo-1.png" tvg-language="Tamil",Life TV
https://lifetv.livebox.co.in/lifetvhls/lifetv.m3u8

#EXTINF:-1 tvg-name="Hebron TV" group-title="Religious" tvg-logo="https://i0.wp.com/hebrontv.in/wp-content/uploads/2023/11/hebron-.png?w=512" tvg-language="Tamil",Hebron TV
https://account20.livebox.co.in/charleshls/live.m3u8

#EXTINF:-1 tvg-name="Arputhar Yesu TV" group-title="Religious" tvg-logo="https://arputharyesutv.net/wp-content/uploads/2022/07/AR-LOGO-PNG.png" tvg-language="Tamil",Arputhar Yesu TV
https://account33.livebox.co.in/jesushelpshls/live.m3u8

#EXTINF:-1 tvg-name="Hosanna TV" group-title="Religious" tvg-logo="https://i.imgur.com/VYorU1L.png" tvg-language="Tamil",Hosanna TV
https://asia.mslivestream.net/mslive/bfba54c5c96a6359e2da0ca35f4998af.sdp/playlist.m3u8

#EXTINF:-1 tvg-name="Gem TV" group-title="News" tvg-logo="https://gemlive.tv/wp-content/uploads/2024/01/final-logo.png" tvg-language="Tamil",Gem TV
https://gemtv.circle7stream.com/gem/fcce47a8559e30755582c396ce7fce9e.sdp/playlist.m3u8`;


function normalizeNameKey(s: string): string {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
}

function parseM3uTag(line: string, tag: string): string {
  const p = `${tag}="`;
  const i = line.indexOf(p);
  if (i === -1) return "";
  const end = line.indexOf('"', i + p.length);
  return end !== -1 ? line.substring(i + p.length, end) : "";
}

const DEFAULT_BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36";

function isJioStreamHost(raw: string): boolean {
  try {
    const h = new URL(raw).hostname.toLowerCase();
    return h === "jio.com" || h.endsWith(".jio.com") || h.endsWith(".jiocdn.com");
  } catch {
    return false;
  }
}

export interface ParseM3uOptions {
  /** Treat entries as standalone local OTT channels (never remap to JioTV IDs, force Tamil/provider group, dedupe exact stream URLs). */
  localPlaylist?: boolean;
  defaultGroup?: string;
  forceGroup?: string;
  defaultLanguage?: string;
}

export function parseM3u(
  content: string,
  fallbackState = { nextId: 9000 },
  opts?: ParseM3uOptions
): ExtraChannel[] {
  const lines = content.split(/\r?\n/);
  const out: ExtraChannel[] = [];
  const localByUrl = opts?.localPlaylist ? new Map<string, number>() : null;
  let name = "";
  let logoUrl = "";
  let group = "";
  let language = opts?.defaultLanguage ?? "Hindi";
  let licenseKey = "";
  let userAgent: string | null = null;
  let referer: string | null = null;
  let origin: string | null = null;
  let cookie = "";
  let isMpd = false;

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx].trim();
    if (!rawLine) continue;

    if (rawLine.startsWith("#EXTINF:")) {
      name = parseM3uTag(rawLine, "tvg-name").trim();
      if (!name) {
        const commaIdx = rawLine.lastIndexOf(",");
        if (commaIdx !== -1) name = rawLine.substring(commaIdx + 1).trim();
      }
      logoUrl = parseM3uTag(rawLine, "tvg-logo");
      group = parseM3uTag(rawLine, "group-title");
      language = parseM3uTag(rawLine, "tvg-language") || opts?.defaultLanguage || "Hindi";
    } else if (rawLine.startsWith("#KODIPROP:inputstream.adaptive.manifest_type=")) {
      const type = rawLine.substring(rawLine.indexOf("=") + 1).trim();
      isMpd = type.toLowerCase() === "mpd";
    } else if (rawLine.startsWith("#KODIPROP:inputstream.adaptive.license_key=")) {
      licenseKey = rawLine.substring(rawLine.indexOf("=") + 1).trim();
    } else if (rawLine.startsWith("#EXTVLCOPT:http-user-agent=")) {
      userAgent = rawLine.substring(rawLine.indexOf("=") + 1).trim();
    } else if (rawLine.startsWith("#EXTVLCOPT:http-referrer=")) {
      referer = rawLine.substring(rawLine.indexOf("=") + 1).trim();
    } else if (rawLine.startsWith("#EXTVLCOPT:http-extra-headers=")) {
      const headerLine = rawLine.substring(rawLine.indexOf("=") + 1).trim();
      if (headerLine.toLowerCase().startsWith("origin:")) {
        origin = headerLine.substring(headerLine.indexOf(":") + 1).trim();
      }
    } else if (rawLine.startsWith("#EXTVLCOPT:http-cookie=")) {
      cookie = rawLine.substring(rawLine.indexOf("=") + 1).trim();
    } else if (!rawLine.startsWith("#") && (rawLine.startsWith("http://") || rawLine.startsWith("https://"))) {
      let streamUrl = rawLine;
      if (streamUrl.includes("?|")) {
        const parts = streamUrl.split("?|");
        streamUrl = parts[0];
      }
      if (streamUrl.toLowerCase().includes(".mpd")) {
        isMpd = true;
      }

      if (opts?.localPlaylist) {
        const rawLogo = logoUrl;
        const finalLogo = /^https?:\/\//i.test(rawLogo.trim()) ? rawLogo.trim() : "";
        const finalGroup = opts.forceGroup ?? (group || opts.defaultGroup || "Tamil Local TV");
        const finalLanguage = opts.defaultLanguage || language || "Tamil";
        const cleanName = name || `Stream ${fallbackState.nextId}`;
        const existingIdx = localByUrl?.get(streamUrl);
        if (existingIdx !== undefined) {
          const prev = out[existingIdx];
          if (/^info(\s+tv)?$/i.test(prev.name.trim()) && !/^info(\s+tv)?$/i.test(cleanName)) {
            out[existingIdx] = {
              ...prev,
              name: cleanName,
              logoUrl: finalLogo || prev.logoUrl,
            };
          }
        } else {
          const channelNumber = fallbackState.nextId++;
          localByUrl?.set(streamUrl, out.length);
          out.push({
            id: String(channelNumber),
            name: cleanName,
            logoUrl: finalLogo,
            group: finalGroup,
            channelNumber,
            streamUrl,
            cookie,
            userAgent: userAgent ?? DEFAULT_BROWSER_UA,
            referer: referer ?? "",
            origin: origin ?? "",
            licenseKey: "",
            isMpd,
            language: finalLanguage,
          });
        }
      } else {
        const norm = normalizeNameKey(name);
        const meta = CHANNEL_METADATA[norm];
        const channelNumber = meta?.channelId ?? fallbackState.nextId++;
        const finalName = (meta?.cleanName ?? name) || `Stream ${channelNumber}`;
        const finalGroup = meta?.group ?? (group || opts?.defaultGroup || "Other");
        const finalLanguage = meta?.language ?? (language || opts?.defaultLanguage || "Hindi");
        const rawLogo = meta?.logoUrl ?? logoUrl;
        const finalLogo = /^https?:\/\//i.test(rawLogo.trim()) ? rawLogo.trim() : "";
        const finalStb = meta?.stbNumber;

        const jioStream = isJioStreamHost(streamUrl);
        const finalUserAgent = userAgent ?? (jioStream ? "@shoebbro" : DEFAULT_BROWSER_UA);
        const finalReferer = referer ?? (jioStream ? "https://www.jiotv.com/" : "");
        const finalOrigin = origin ?? (jioStream ? "https://www.jiotv.com" : "");

        out.push({
          id: String(channelNumber),
          name: finalName,
          logoUrl: finalLogo,
          group: finalGroup,
          channelNumber,
          streamUrl,
          cookie,
          userAgent: finalUserAgent,
          referer: finalReferer,
          origin: finalOrigin,
          licenseKey,
          isMpd,
          language: finalLanguage,
          stbNumber: finalStb,
        });
      }

      // reset
      name = "";
      logoUrl = "";
      group = "";
      language = opts?.defaultLanguage ?? "Hindi";
      licenseKey = "";
      userAgent = null;
      referer = null;
      origin = null;
      cookie = "";
      isMpd = false;
    }
  }
  return out;
}

export function isTokenExpired(streamUrl?: string, cookie?: string): boolean {
  let token = "";
  if (streamUrl && streamUrl.includes("__hdnea__=")) {
    token = streamUrl.substring(streamUrl.indexOf("__hdnea__=") + 10).split("&")[0];
  } else if (cookie && cookie.includes("__hdnea__=")) {
    token = cookie.substring(cookie.indexOf("__hdnea__=") + 10).split(";")[0];
  }
  if (!token) return false;

  const m = /exp=(\d+)/.exec(token);
  if (!m) return false;
  const expSec = Number(m[1]);
  if (!Number.isFinite(expSec)) return false;

  const nowSec = Math.floor(Date.now() / 1000);
  return nowSec >= expSec - 180; // Expired or expiring within 3 minutes
}


/**
 * The token feed may only renew a channel's own DASH file: it has listed channels with another
 * channel's or Jio's Widevine link (#30, #33), which must never replace the playlist's stream.
 */
export function tokenFits(ch: { isMpd?: boolean; streamUrl: string }, tokenUrl: string): boolean {
  return !!ch.isMpd && ch.streamUrl.split("?")[0] === tokenUrl.split("?")[0];
}


export function clearKeyToShakaDrm(clearKeyStr: string): Record<string, string> {
  const pairs = clearKeyStr.split(",");
  const out: Record<string, string> = {};
  for (const p of pairs) {
    const [kidHex, kHex] = p.trim().split(":");
    if (kidHex && kHex) {
      out[kidHex.toLowerCase()] = kHex.toLowerCase();
    }
  }
  return out;
}


export function parseLiveTokensJson(rawJson: string): Map<string, { streamUrl: string; cookie: string; expSec: number }> {
  const out = new Map<string, { streamUrl: string; cookie: string; expSec: number }>();
  if (!rawJson) return out;
  try {
    const root = JSON.parse(rawJson);
    const items: any[] = [];
    if (Array.isArray(root.failed_results)) items.push(...root.failed_results);
    if (Array.isArray(root.successful_results)) items.push(...root.successful_results);

    for (const item of items) {
      const cid = String(item.channel_id ?? "");
      if (!cid) continue;
      const furl = String(item.error_details?.final_url || item.final_url || "");
      if (!furl.includes("__hdnea__=")) continue;

      const token = furl.substring(furl.indexOf("__hdnea__=") + 10).split("&")[0];
      const cookieStr = `__hdnea__=${token}`;
      const m = /exp=(\d+)/.exec(token);
      const expSec = m ? Number(m[1]) : 0;
      out.set(cid, { streamUrl: furl, cookie: cookieStr, expSec });
    }
  } catch {
    // ignore malformed json
  }
  return out;
}

export interface LocalPlaylistPayload {
  text: string;
  group: string;
  language: string;
}

export function buildExtraChannelMap(
  remotePlaylists: string[] = [],
  localPlaylists: LocalPlaylistPayload[] = []
): Map<string, ExtraChannel> {
  const fallbackState = { nextId: 9000 };
  const localFallbackState = { nextId: 20001 };
  const channels: ExtraChannel[] = [];
  for (const text of remotePlaylists) {
    if (text) channels.push(...parseM3u(text, fallbackState));
  }
  channels.push(...parseM3u(EMBEDDED_ZEE_M3U, fallbackState));
  channels.push(...parseM3u(EMBEDDED_SPORTS_M3U, fallbackState));
  channels.push(...parseM3u(EMBEDDED_SONY_M3U, fallbackState));
  channels.push(...parseM3u(EMBEDDED_REGIONAL_M3U, fallbackState));

  for (const lp of localPlaylists) {
    if (!lp.text) continue;
    channels.push(
      ...parseM3u(lp.text, localFallbackState, {
        localPlaylist: true,
        forceGroup: lp.group,
        defaultLanguage: lp.language,
      })
    );
  }

  const map = new Map<string, ExtraChannel>();
  for (const ch of channels) {
    const key = String(ch.channelNumber);
    const existing = map.get(key);
    if (existing) {
      const existingExpired = isTokenExpired(existing.streamUrl, existing.cookie);
      const nextExpired = isTokenExpired(ch.streamUrl, ch.cookie);
      if (!(existingExpired && !nextExpired)) continue;
    }
    map.set(key, ch);
    map.set(`zee_${ch.channelNumber}`, ch);
  }
  return map;
}

export function extraMapToChannels(map: Map<string, ExtraChannel>): Channel[] {
  const seen = new Set<number>();
  const list: Channel[] = [];
  for (const ch of map.values()) {
    if (seen.has(ch.channelNumber)) continue;
    seen.add(ch.channelNumber);
    list.push({
      id: String(ch.channelNumber),
      name: ch.name,
      logoUrl: ch.logoUrl,
      group: ch.group,
      language: ch.language,
      isDrm: ch.isMpd && !!ch.licenseKey,
      isCatchup: false,
      channelNumber: ch.channelNumber,
      stbNumber: ch.stbNumber,
      isPremium: true,
      planType: "extra",
    });
  }
  return list.sort((a, b) => a.channelNumber - b.channelNumber);
}
