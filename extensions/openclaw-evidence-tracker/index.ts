import { Type } from "@sinclair/typebox";

type VerificationVerdict = "GREEN" | "YELLOW" | "RED";
type VerificationStatus = "VERIFIED" | "BLOCKED" | "IDENTITY_CONFLICT";

function extractNumericDetails(text: string): string[] {
  return [...text.matchAll(/(?<![\p{L}\d.])\d+(?:,\d{3})*(?:\.\d+)?(?:\s*%(?!\d)|(?![\d.]))/gu)]
    .map((match) => match[0].replace(/[,\s]/g, "").toLowerCase());
}

function applyDeterministicEvidenceRules(
  claim: string,
  citedSource: string,
  paperAbstract: string,
  paperTitle: string,
  result: { verdict: VerificationVerdict; reason: string; confidence: number }
): { verdict: VerificationVerdict; reason: string; confidence: number } {
  const claimLower = claim.toLowerCase();
  const sourceLower = `${citedSource}\n${paperTitle}\n${paperAbstract}`.toLowerCase();
  const claimNumbers = extractNumericDetails(claim);
  const sourceNumbers = new Set(extractNumericDetails(sourceLower));
  const missingNumbers = [...new Set(claimNumbers)]
    .filter((number) => !sourceNumbers.has(number));

  const unsupportedStrength = /(outperform|state[- ]of[- ]the[- ]art|sota|prove|guarantee|significant|substantial|大幅|显著|证明|保证|必然|性能预期|优于)/i;

  if (result.verdict === "GREEN" && unsupportedStrength.test(claim) && !unsupportedStrength.test(sourceLower)) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: possible Overclaim. The claim uses strong performance/proof language that is not directly present in the available source text. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.6),
    };
  }

  if (result.verdict === "GREEN" && missingNumbers.length > 0) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: exact numeric details were not found in the audited full-text evidence (${missingNumbers.join(", ")}). The source may support a weaker qualitative version only. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.65),
    };
  }

  if (result.verdict === "GREEN" && /new idea|proposed|we propose|我提出|新的研究|科研 idea/i.test(claimLower)) {
    return {
      verdict: "YELLOW",
      reason: `Deterministic downgrade: new research ideas can be supported by prior work only indirectly unless the exact idea has been tested in the cited source. ${result.reason}`,
      confidence: Math.min(result.confidence, 0.6),
    };
  }

  return result;
}// 闂傚倸鍊搁崐椋庣矆娴ｅ搫顥氭い鎾卞灩绾惧潡鏌曢崼婵愭Ц缂佲偓婢舵劗鍙撻柛銉ｅ妿閳藉鏌ｉ妶澶岀暫闁哄矉绱曟禒锔炬嫚閹绘帒顫撻梻浣虹帛閹稿鎯勯鐐茶摕闁绘柨鍚嬮崵瀣亜閹哄棗浜炬繝寰枫倕袚缂佺粯鐩畷銊╊敊閸撗呭帨闂備礁鎼懟顖滅矓瑜版帒绠栨繝濠傚悩閻旂厧浼犻柛鏇炵仛缂嶅倿姊婚崒娆戭槮闁圭⒈鍋婇獮濠呯疀濞戞瑥浜楅梺璺ㄥ枔婵挳寮伴妷鈺傜叆闁绘柨鎼瓭缂備胶濮甸惄顖炲蓟閺囩喓绡€闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺?// Scientific Evidence Chain Tracker for OpenClaw
// 缂傚倸鍊搁崐鎼佸磹妞嬪海鐭嗗〒姘ｅ亾閽樻繂霉閸忓吋缍戦柛銊ュ€婚幉鎼佹偋閸繄鐟查梺绋款儏椤︾敻寮昏缁犳稑顫濋崗鑲╃Х闂佽瀛╃喊宥夋嚌妤ｅ啯绠掗梻浣瑰缁诲倸煤閿曞倸鍚归柍褜鍓涚槐鎾存媴妞嬪海鐡樼紓浣哄У閹告悂锝炶箛鎾佹椽顢旈崨顓涘亾闁垮浜滈柟鍝勬娴滃墽绱撴担鎻掍壕闂佸憡鍔﹂崰妤呮偂濞嗗浚娓婚悗锝庝邯椤庢鏌涘Ο缁樺唉闁哄矉缍侀獮娆撳礃瑜旈崑妤€顪冮妶鍐ㄧ仾婵☆偄鍟悾鐑藉Ω閳哄﹥鏅ｉ梺缁橆焽閸嬶綁宕戦埄鍐瘈?//
// Purpose: Monitor and verify citations when OpenClaw agent generates research ideas
// 闂傚倸鍊搁崐鐑芥嚄閸洖纾块柣銏㈩焾閻ら箖鏌嶉崫鍕櫣缂佹劖顨嗛幈銊ヮ潨閸℃骞嬮梺鍝勵儐濡啴寮婚悢鍛婄秶濡わ絽鍟宥夋⒑閸濆嫭濯奸柛鎾村哺楠炲牓濡搁妷搴ｅ枛瀹曠螖閳ь剟骞楅悽鐢电＜闁告挆鍐綑闂佹悶鍎崝搴ㄥ储閻㈠憡鐓熼柣姗嗗枛婵″吋銇勯敂璇茬仸鐎规洦鍨伴悾鐑藉炊閿濆懍澹曞┑顔斤供閸橀箖骞婇崘顔芥嚉闁哄稁鍘介悡鐔镐繆椤栨氨浠㈤柣銊︽そ閺岋綁骞掗弬鍨箣闂?OpenClaw agent 闂傚倸鍊搁崐鐑芥倿閿曞倹鍎戠憸鐗堝笒閸ㄥ倸鈹戦悩瀹犲缂佹劖顨婇弻鐔兼偋閸喓鍑￠梺鎼炲妼閸婂綊骞堥妸銉庣喖宕归鎯у缚闂備胶顭堢€涒晠鏁冮姀銈呰摕闁跨喓濮寸粈鍐煏婵炲灝鍔楅柛瀣崌閹晫绮欓幐搴ｂ偓顒勬⒑?idea 闂傚倸鍊搁崐椋庣矆娓氣偓楠炴牠顢曢敃鈧悿顔姐亜閹板墎绋绘繛鍛█楠炴牜鍒掔憴鍕碘偓鍡涙煛鐎ｎ偅顥堥柡宀€鍠撻埀顒佺⊕椤洨绮婚妷鈺傜厱闁靛牆妫欑粈瀣煛瀹€瀣瘈鐎规洖鐖奸崺鈩冩媴閸ラ绉柡宀嬬節瀹曞崬螖閸愵亶鍟嬮梻浣告惈閻鎹㈠┑鍡欐殾闁圭儤鍩堝鈺傘亜閹捐泛浠ч柣娑掓櫊濮?//
// Workflow:
// 1. User uploads PDF and asks agent to generate ideas
// 2. Agent reads PDF and generates ideas (with citations)
// 3. Plugin records each citation the agent makes
// 4. Plugin verifies each citation against academic databases
// 5. Plugin generates color-coded evidence chain report
// 闂傚倸鍊搁崐椋庣矆娴ｅ搫顥氭い鎾卞灩绾惧潡鏌曢崼婵愭Ц缂佲偓婢舵劗鍙撻柛銉ｅ妿閳藉鏌ｉ妶澶岀暫闁哄矉绱曟禒锔炬嫚閹绘帒顫撻梻浣虹帛閹稿鎯勯鐐茶摕闁绘柨鍚嬮崵瀣亜閹哄棗浜炬繝寰枫倕袚缂佺粯鐩畷銊╊敊閸撗呭帨闂備礁鎼懟顖滅矓瑜版帒绠栨繝濠傚悩閻旂厧浼犻柛鏇炵仛缂嶅倿姊婚崒娆戭槮闁圭⒈鍋婇獮濠呯疀濞戞瑥浜楅梺璺ㄥ枔婵挳寮伴妷鈺傜叆闁绘柨鎼瓭缂備胶濮甸惄顖炲蓟閺囩喓绡€闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺鍛娚戦幃鍌氼潖閾忚鍏滈柛娑卞幘閸旂兘姊洪崨濠冪叆缂佸鎸抽崺銏狀吋閸滀胶鍙嗛梺鍓插亞閸犳捇宕㈤幘缁樷拺缂備焦锚閻忥箓鏌ㄥ顑芥斀妞ゆ梻鎳撴禍楣冩⒒閸屾瑧顦﹂柟纰卞亰楠炲﹨绠涘☉娆忎簵闂佽法鍠撴慨鎾及閵夆晜鐓ラ柣鏂挎惈瀛濈紓浣哄У閻╊垶寮婚弴鐔虹瘈闊洦绋掗宥夋⒑缂佹绠栧┑鐐诧工椤繘宕崟顓熸闂佹悶鍎滈崘顭戠€遍梻鍌欑閹诧繝寮婚妸褎宕叉俊顖欒閸ゆ洟鏌＄仦璇插姎闁藉啰鍠栭弻鏇熷緞閸繂濮㈤梺?


// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?Types 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻?

type CitationSourceType = "uploaded_pdf" | "external_literature";

interface DocumentPage {
  page_number: number;
  text: string;
}

interface ParsedDocument {
  file_path: string;
  sha256: string;
  page_count: number;
  pages: DocumentPage[];
}

interface EvidenceExcerpt {
  page_number: number;
  text: string;
  lexical_score: number;
  bm25_score?: number;
  vector_score?: number;
  hint_score?: number;
  retrieval_sources?: string[];
}

interface Citation {
  citation_id: string;
  claim: string; // The claim/statement being made
  cited_source: string; // What the agent cited (title, author, etc.)
  context: string; // Context where this citation appears
  source_type: CitationSourceType;
  source_url?: string;
  page_hint?: number[];
  section_hint?: string;
  atomic_parent_id?: string;
  recorded_at: string;
}

interface VerifiedCitation extends Citation {
  verdict: VerificationVerdict | null;
  verdict_emoji: string;
  verification_reason: string;
  actual_source_title?: string;
  actual_source_url?: string;
  support_level: number; // 0-1 score
  verification_status?: VerificationStatus;
  evidence_excerpts?: EvidenceExcerpt[];
  fulltext_path?: string;
}

interface EvidenceSession {
  session_id: string;
  source_paper: string;
  idea_title: string;
  started_at: string;
  citations: Citation[];
  verified_citations: VerifiedCitation[];
  source_document?: ParsedDocument;
  is_active: boolean;
}

// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?State Management 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮?

let currentSession: EvidenceSession | null = null;
const sessionHistory: EvidenceSession[] = [];

// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?Citation Validation Helpers 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾?

// Extract DOI from citation string
function extractDOI(citation: string): string | null {
  const doiPattern = /10\.\d{4,}\/[^\s,)]+/;
  const match = citation.match(doiPattern);
  return match ? match[0].replace(/[,.]$/, '') : null;
}

// Extract arXiv ID from citation string
function extractArxivId(citation: string): string | null {
  // Only accept IDs explicitly marked as arXiv. Do not treat bare numbers
  // such as 2206.14864 as arXiv IDs, because models often hallucinate them.
  const arxivPattern = /(?:arXiv\s*:\s*|arxiv\.org\/abs\/)(\d{4}\.\d{4,5})(?:v\d+)?/i;
  const match = citation.match(arxivPattern);
  return match ? match[1] : null;
}

function normalizeSourceTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(?:doi|arxiv|url)\s*:\s*\S+/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function externalSourceIdentity(
  citation: VerifiedCitation,
  registry: LiteratureRegistryRecord[] = [],
): string {
  const sourceText = [
    citation.cited_source,
    citation.source_url,
    citation.actual_source_title,
    citation.actual_source_url,
  ].filter(Boolean).join(" ");
  const doi = extractDOI(sourceText);
  const arxivId = extractArxivId(sourceText);
  const title = citation.actual_source_title || extractTitle(citation.cited_source) || citation.cited_source;
  const matchedRecord = registry.find(record => papersReferToSameWork(record, {
    title,
    doi: doi || undefined,
    arxiv_id: arxivId || undefined,
  }));
  if (matchedRecord) return matchedRecord.canonical_id;
  if (doi) return `doi:${doi.toLowerCase()}`;
  if (arxivId) return `arxiv:${arxivId.toLowerCase()}`;
  const normalizedTitle = normalizeSourceTitle(title);
  return `title:${normalizedTitle}`;
}

function normalizeClaimForReplacement(claim: string): string {
  return claim
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function validateCitationReplacement(original: Citation, replacement: Citation): string | null {
  if (original.source_type !== replacement.source_type) {
    return "source_type cannot change";
  }
  if (normalizeClaimForReplacement(original.claim) !== normalizeClaimForReplacement(replacement.claim)) {
    return "claim text cannot change";
  }

  const originalDoi = extractDOI(`${original.cited_source} ${original.source_url || ""}`)?.toLowerCase();
  const replacementDoi = extractDOI(`${replacement.cited_source} ${replacement.source_url || ""}`)?.toLowerCase();
  if (originalDoi && replacementDoi && originalDoi !== replacementDoi) {
    return "DOI identifies a different paper";
  }

  const originalArxiv = extractArxivId(`${original.cited_source} ${original.source_url || ""}`)?.toLowerCase();
  const replacementArxiv = extractArxivId(`${replacement.cited_source} ${replacement.source_url || ""}`)?.toLowerCase();
  if (originalArxiv && replacementArxiv && originalArxiv !== replacementArxiv) {
    return "arXiv ID identifies a different paper";
  }

  const originalTitle = extractTitle(original.cited_source);
  const replacementTitle = extractTitle(replacement.cited_source);
  if (
    originalTitle
    && replacementTitle
    && titleSimilarity(originalTitle, replacementTitle) < 0.72
  ) {
    return "title identifies a different paper";
  }

  return null;
}

function sourceUrlFromText(text: string): string | undefined {
  const doi = extractDOI(text);
  if (doi) return `https://doi.org/${doi}`;

  const arxivId = extractArxivId(text);
  if (arxivId) return `https://arxiv.org/abs/${arxivId}`;

  const urlMatch = text.match(/https?:\/\/\S+/i);
  return urlMatch ? urlMatch[0].replace(/[),.]+$/, "") : undefined;
}

// Extract author and year from citation string
function extractAuthorYear(citation: string): { author: string; year: string } | null {
  // Pattern: "Author et al., Year" or "Author et al. (Year)"
  const pattern1 = /([A-Z][a-z]+(?:\s+et\s+al\.?)?)[,\s]+(\d{4})/;
  const match1 = citation.match(pattern1);
  if (match1) {
    return { author: match1[1].replace(/\s+et\s+al\.?/, ''), year: match1[2] };
  }

  // Pattern: "(Author et al., Year)"
  const pattern2 = /\(([A-Z][a-z]+(?:\s+et\s+al\.?)?)[,\s]+(\d{4})\)/;
  const match2 = citation.match(pattern2);
  if (match2) {
    return { author: match2[1].replace(/\s+et\s+al\.?/, ''), year: match2[2] };
  }

  return null;
}

function cleanTitleCandidate(candidate: string): string {
  return candidate
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, "")
    .replace(/\s+(?:arXiv|doi|DOI|URL):.*$/i, "")
    .replace(/\s+(?:Referenced as|Reference \[\d+\]|Relevant work|Source)\b[\s\S]*$/i, "")
    .replace(/\s+(?:bioRxiv|medRxiv|arXiv|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|Nature|Science|Cell)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;,]+$/, "")
    .trim();
}

function isGenericTitleCandidate(candidate: string): boolean {
  const normalized = normalizeTitleForMatch(candidate);
  if (!normalized) return true;
  if (normalized.length < 12) return true;
  if (/^(relevant work|reference|referenced as|source|url|doi|arxiv|section|figure|table)\b/i.test(candidate.trim())) {
    return true;
  }
  if (/^(bioRxiv|medRxiv|arXiv|DOI|URL)\b/i.test(candidate.trim())) {
    return true;
  }
  return false;
}

function maybeTitle(candidate: string): string | null {
  const cleaned = cleanTitleCandidate(candidate);
  return isGenericTitleCandidate(cleaned) ? null : cleaned;
}

// Extract title from citation string (improved heuristic)
function extractTitle(citation: string): string | null {
  const citationBeforeLocation = citation
    .replace(/\s+(?:Section|Sec\.?|Figure|Fig\.?|Table|Appendix|Eq\.?|Equation)\b[\s\S]*$/i, "")
    .replace(/\s+URL:\s*\S+.*$/i, "")
    .replace(/\s+https?:\/\/\S+.*$/i, "")
    .trim();

  // Common format: "Author et al., Paper Title, bioRxiv/arXiv/Venue 2024".
  // This avoids treating trailing labels such as "Relevant work:" as titles.
  const titleBeforeVenueMatch = citationBeforeLocation.match(
    /^[^,]+,\s*([^,]+?(?:[:：][^,]+?)?),\s*(?:bioRxiv|medRxiv|arXiv|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|Nature|Science|Cell|\d{4})\b/i
  );
  if (titleBeforeVenueMatch) {
    const title = maybeTitle(titleBeforeVenueMatch[1]);
    if (title) return title;
  }

  // APA-like format: "Author, A. (2024). Paper Title. arXiv:..."
  // Run this before comma splitting because author initials contain commas.
  const apaMatch = citationBeforeLocation.match(/\(\d{4}\)\.\s*([^.;]+(?:[:][^.;]+)?)/i);
  if (apaMatch) {
    const title = maybeTitle(apaMatch[1]);
    if (title) return title;
  }

  // Sentence-style bibliography:
  // "Authors. Full paper title. Journal/Venue 2024. DOI: ..."
  // This must run before comma splitting because many scientific titles
  // contain commas that are not author separators.
  const sentenceStyleMatch = citationBeforeLocation.match(
    /^[^.]{2,180}\.\s+(.+?)\.\s+(?:Journal|Proceedings|Transactions|Nature|Science|Cell|NeurIPS|ICLR|ICML|CVPR|ECCV|AAAI|ACL|EMNLP|IEEE|ACM|bioRxiv|medRxiv|arXiv|\d{4}\b)/i
  );
  if (sentenceStyleMatch) {
    const title = maybeTitle(sentenceStyleMatch[1]);
    if (title) return title;
  }

  // Look for quoted title only when the quote appears in the bibliographic
  // part, not in a section-specific evidence snippet.
  const quotedPattern = /"([^"]+)"/;
  const match = citationBeforeLocation.match(quotedPattern);
  if (match) {
    const title = maybeTitle(match[1]);
    if (title) return title;
  }

  // Look for title after comma (common format: "Author et al., Year, Title")
  const parts = citationBeforeLocation.split(',');
  if (parts.length >= 3) {
    let potentialTitle = parts.slice(2).join(',').trim();

    // Remove arXiv ID, DOI, and other metadata from title
    potentialTitle = potentialTitle
      .replace(/,?\s*arXiv:\d+\.\d+/gi, '')
      .replace(/,?\s*doi:\S+/gi, '')
      .replace(/,?\s*pp?\.\s*\d+/gi, '')
      .replace(/,?\s*vol\.\s*\d+/gi, '')
      .trim();

    // Filter out if it's too short or looks like metadata
    const title = maybeTitle(potentialTitle);
    if (title && !title.match(/^\d+$|^pp?\.|^vol\./i)) {
      return title;
    }
  }

  if (parts.length >= 2) {
    const title = maybeTitle(parts[1]);
    if (title && !/^\d{4}$/.test(title)) {
      return title;
    }
  }

  // Look for capitalized phrase that might be a title (at least 3 words)
  const titlePattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){2,})/;
  const titleMatch = citation.match(titlePattern);
  if (titleMatch && titleMatch[1].length > 20) {
    const title = maybeTitle(titleMatch[1]);
    if (title) return title;
  }

  return null;
}

// Calculate title similarity using Jaccard index
function normalizeTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleSimilarity(title1: string, title2: string): number {
  const t1 = normalizeTitleForMatch(title1);
  const t2 = normalizeTitleForMatch(title2);

  const words1 = new Set(t1.split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(t2.split(/\s+/).filter(w => w.length > 2));

  const intersection = new Set([...words1].filter(w => words2.has(w)));
  const union = new Set([...words1, ...words2]);

  return union.size > 0 ? intersection.size / union.size : 0;
}

function citationTitleCompatible(citedSource: string, foundTitle: string, minSimilarity = 0.45): { compatible: boolean; reason: string; similarity: number } {
  const citedTitle = extractTitle(citedSource);
  if (!citedTitle || citedTitle.length < 12 || !foundTitle) {
    return { compatible: true, reason: "No explicit cited title available for strict title check", similarity: 1 };
  }

  const citedNorm = normalizeTitleForMatch(citedTitle);
  const foundNorm = normalizeTitleForMatch(foundTitle);
  if (citedNorm && foundNorm && (foundNorm.includes(citedNorm) || citedNorm.includes(foundNorm))) {
    return {
      compatible: true,
      reason: `Cited title "${citedTitle}" is compatible with found title "${foundTitle}"`,
      similarity: 1
    };
  }

  const similarity = titleSimilarity(citedTitle, foundTitle);
  return {
    compatible: similarity >= minSimilarity,
    reason: `Cited title "${citedTitle}" vs found title "${foundTitle}" similarity ${(similarity * 100).toFixed(0)}%`,
    similarity
  };
}

// Validate citation exists using free APIs (with retry)
async function validateCitationExists(
  citedSource: string
): Promise<{ exists: boolean; metadata: any; doi?: string; sourceUrl?: string; reason?: string }> {

  const doi = extractDOI(citedSource);
  const arxivId = extractArxivId(citedSource);
  const title = extractTitle(citedSource);
  const authorYear = extractAuthorYear(citedSource);

  console.log(`[validateCitationExists] Checking: "${citedSource}"`);
  console.log(`  - DOI: ${doi || 'none'}`);
  console.log(`  - arXiv: ${arxivId || 'none'}`);
  console.log(`  - Title: ${title || 'none'}`);
  console.log(`  - Author+Year: ${authorYear ? `${authorYear.author} ${authorYear.year}` : 'none'}`);

  const userAgent = { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0 (mailto:12312405@mail.sustech.edu.cn)' };

  // Helper function to retry API calls
  async function retryFetch(url: string, options: any, maxRetries = 2): Promise<Response> {
    for (let i = 0; i <= maxRetries; i++) {
      try {
        const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
        return response;
      } catch (err) {
        if (i === maxRetries) throw err;
        console.log(`  Retry ${i + 1}/${maxRetries} after error:`, err);
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1))); // exponential backoff
      }
    }
    throw new Error('Max retries exceeded');
  }

  // ========================================
  // STRATEGY 1: Use arXiv ID if available (highest priority)
  // ========================================
  if (arxivId) {
    console.log(`  [Strategy 1] Using arXiv ID: ${arxivId}`);

    // 1a. Try arXiv API directly (fast, authoritative)
    try {
      console.log(`    arXiv.org API/page...`);
      const arxivMetadata = await fetchArxivMetadata(arxivId, retryFetch);
      if (arxivMetadata?.title) {
        const titleCheck = citationTitleCompatible(citedSource, arxivMetadata.title, 0.45);
        if (!titleCheck.compatible) {
          console.log(`  arXiv title mismatch: ${titleCheck.reason}`);
          throw new Error(`arXiv:${arxivId} title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  Found via arXiv: ${arxivMetadata.title}`);
        return {
          exists: true,
          metadata: arxivMetadata,
          doi: null,
          sourceUrl: `https://arxiv.org/abs/${arxivId}`
        };
      }
    } catch (err) {
      console.error('    arXiv metadata failed:', err);
    }

    // 1b. Try Semantic Scholar with arXiv ID
    try {
      console.log(`    闂?Semantic Scholar (arXiv:${arxivId})...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/arXiv:${arxivId}?fields=title,abstract,authors,year,citationCount,fieldsOfStudy,paperId,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        const titleCheck = citationTitleCompatible(citedSource, data.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  闂?Semantic Scholar arXiv title mismatch: ${titleCheck.reason}`);
          throw new Error(`Semantic Scholar arXiv title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }
        console.log(`  闂?Found via Semantic Scholar (arXiv): ${data.title}`);
        return {
          exists: true,
          metadata: { ...data, url: data.url || `https://arxiv.org/abs/${arxivId}` },
          doi: data.externalIds?.DOI || doi,
          sourceUrl: data.url || `https://arxiv.org/abs/${arxivId}`
        };
      }
    } catch (err) {
      console.error('    闂?Semantic Scholar (arXiv) failed:', err);
    }

    // If arXiv ID search failed, continue to DOI/title search
    console.log(`  闂?arXiv ID search failed, trying other methods...`);
  }

  // ========================================
  // STRATEGY 2: Use DOI if available (second priority)
  // ========================================
  if (doi) {
    console.log(`  [Strategy 2] Using DOI: ${doi}`);

    // 2a. Try CrossRef API
    try {
      console.log(`    闂?CrossRef...`);
      const response = await retryFetch(`https://api.crossref.org/works/${doi}`, { headers: userAgent });
      if (response.ok) {
        const data = await response.json();
        const crossrefMetadata = {
          title: data.message.title?.[0],
          abstract: data.message.abstract,
          authors: data.message.author,
          year: data.message.published?.['date-parts']?.[0]?.[0],
          fieldsOfStudy: data.message.subject || []
        };

        const titleCheck = citationTitleCompatible(citedSource, crossrefMetadata.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  闂?CrossRef DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`CrossRef DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  闂?Found via CrossRef: ${crossrefMetadata.title}`);

        // If CrossRef has abstract, return immediately
        if (crossrefMetadata.abstract) {
          return {
            exists: true,
            metadata: { ...crossrefMetadata, url: `https://doi.org/${doi}` },
            doi,
            sourceUrl: `https://doi.org/${doi}`
          };
        }

        // Otherwise, try Semantic Scholar for abstract
        console.log(`    CrossRef has no abstract, trying OpenAlex/Semantic Scholar...`);
        try {
          const openAlexResponse = await retryFetch(
            `https://api.openalex.org/works/https://doi.org/${doi}`,
            { headers: userAgent }
          );
          if (openAlexResponse.ok) {
            const openAlexData = await openAlexResponse.json();
            if (!crossrefMetadata.abstract && openAlexData.abstract_inverted_index) {
              crossrefMetadata.abstract = abstractFromOpenAlex(openAlexData.abstract_inverted_index);
            }
            crossrefMetadata.fieldsOfStudy = crossrefMetadata.fieldsOfStudy.length > 0
              ? crossrefMetadata.fieldsOfStudy
              : (openAlexData.concepts || []).map((c: any) => c.display_name).filter(Boolean);
          }
        } catch (openAlexErr) {
          console.error(`    OpenAlex DOI abstract fetch failed:`, openAlexErr);
        }

        try {
          const s2Response = await retryFetch(
            `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=abstract`,
            { headers: userAgent }
          );
          if (s2Response.ok) {
            const s2Data = await s2Response.json();
            if (s2Data.abstract) {
              console.log(`  闂?Found abstract via Semantic Scholar`);
              crossrefMetadata.abstract = s2Data.abstract;
            }
          }
        } catch (s2Err) {
          console.error(`    闂?Semantic Scholar abstract fetch failed:`, s2Err);
        }

        // Return CrossRef metadata (with or without abstract from S2)
        return {
          exists: true,
          metadata: { ...crossrefMetadata, url: `https://doi.org/${doi}` },
          doi,
          sourceUrl: `https://doi.org/${doi}`
        };
      }
    } catch (err) {
      console.error('    闂?CrossRef failed:', err);
    }

    // 2b. Try OpenAlex with DOI. This is often more stable for publisher
    // pages where direct URL fetching is blocked by the gateway.
    try {
      console.log(`    OpenAlex (DOI)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works/https://doi.org/${doi}`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        const metadata = {
          title: data.display_name,
          abstract: data.abstract_inverted_index ? abstractFromOpenAlex(data.abstract_inverted_index) : "",
          authors: data.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
          year: data.publication_year,
          fieldsOfStudy: (data.concepts || []).map((c: any) => c.display_name).filter(Boolean),
          url: data.doi || data.id,
        };

        const titleCheck = citationTitleCompatible(citedSource, metadata.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  OpenAlex DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`OpenAlex DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }

        console.log(`  Found via OpenAlex DOI: ${metadata.title}`);
        return {
          exists: true,
          metadata,
          doi,
          sourceUrl: metadata.url || `https://doi.org/${doi}`,
        };
      }
    } catch (err) {
      console.error('    OpenAlex (DOI) failed:', err);
    }

    // 2c. Try Semantic Scholar with DOI
    try {
      console.log(`    闂?Semantic Scholar (DOI)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=title,abstract,authors,year,citationCount,fieldsOfStudy,paperId,externalIds`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        const titleCheck = citationTitleCompatible(citedSource, data.title || "", 0.45);
        if (!titleCheck.compatible) {
          console.log(`  闂?Semantic Scholar DOI title mismatch: ${titleCheck.reason}`);
          throw new Error(`Semantic Scholar DOI title mismatch; continue multi-source verification. ${titleCheck.reason}`);
        }
        console.log(`  闂?Found via Semantic Scholar (DOI): ${data.title}`);
        return {
          exists: true,
          metadata: { ...data, url: data.url || `https://doi.org/${doi}` },
          doi,
          sourceUrl: data.url || `https://doi.org/${doi}`
        };
      }
    } catch (err) {
      console.error('    闂?Semantic Scholar (DOI) failed:', err);
    }

    console.log(`  闂?DOI search failed, trying title search...`);
  }

  // ========================================
  // STRATEGY 3: Fallback to title search (lowest priority)
  // ========================================
  if (title && title.length > 10) {
    console.log(`  [Strategy 3] Using title search: "${title}"`);

    // 3a. Try Semantic Scholar title search
    try {
      console.log(`    闂?Semantic Scholar (title)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(title)}&limit=3&fields=title,abstract,authors,year,paperId,fieldsOfStudy,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          // Find best title match
          for (const paper of data.data) {
            const similarity = titleSimilarity(title, paper.title);
            console.log(`      - "${paper.title}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
            if (similarity > 0.6) {
              console.log(`  闂?Found via title match`);
              return {
                exists: true,
                metadata: paper,
                doi: paper.externalIds?.DOI,
                sourceUrl: paper.url || (paper.externalIds?.DOI ? `https://doi.org/${paper.externalIds.DOI}` : undefined)
              };
            }
          }
        }
      }
    } catch (err) {
      console.error('    闂?Semantic Scholar (title) failed:', err);
    }

    // 3b. Try OpenAlex title search
    try {
      console.log(`    OpenAlex (title)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(title)}&per-page=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const work of data.results || []) {
          const paperTitle = work.display_name || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via OpenAlex title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index) : "",
                authors: work.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
                year: work.publication_year,
                fieldsOfStudy: (work.concepts || []).map((c: any) => c.display_name).filter(Boolean),
                url: work.doi || work.id,
                doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
                best_oa_location: work.best_oa_location,
                primary_location: work.primary_location,
                locations: work.locations,
              },
              doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
              sourceUrl: work.doi || work.id,
            };
          }
        }
      }
    } catch (err) {
      console.error('    OpenAlex (title) failed:', err);
    }

    // 3c. Try CrossRef title search
    try {
      console.log(`    CrossRef (title)...`);
      const response = await retryFetch(
        `https://api.crossref.org/works?query.title=${encodeURIComponent(title)}&rows=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const item of data.message?.items || []) {
          const paperTitle = item.title?.[0] || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via CrossRef title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: item.abstract || "",
                authors: item.author || [],
                year: item.published?.['date-parts']?.[0]?.[0],
                fieldsOfStudy: item.subject || [],
                url: item.DOI ? `https://doi.org/${item.DOI}` : item.URL,
              },
              doi: item.DOI,
              sourceUrl: item.DOI ? `https://doi.org/${item.DOI}` : item.URL,
            };
          }
        }
      }
    } catch (err) {
      console.error('    CrossRef (title) failed:', err);
    }

    // 3d. Try Europe PMC title search. Useful for biomedical papers and
    // preprints where publisher pages are blocked.
    try {
      console.log(`    Europe PMC (title)...`);
      const response = await retryFetch(
        `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(`"${title}"`)}&format=json&pageSize=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const result of data.resultList?.result || []) {
          const paperTitle = result.title || "";
          const similarity = titleSimilarity(title, paperTitle);
          console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
          if (similarity > 0.6) {
            console.log(`  Found via Europe PMC title match`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: result.abstractText || "",
                authors: result.authorString ? [{ name: result.authorString }] : [],
                year: result.pubYear ? parseInt(result.pubYear) : undefined,
                fieldsOfStudy: ["Biomedical literature"],
                url: result.doi ? `https://doi.org/${result.doi}` : (result.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${result.pmid}` : undefined),
              },
              doi: result.doi,
              sourceUrl: result.doi ? `https://doi.org/${result.doi}` : (result.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${result.pmid}` : undefined),
            };
          }
        }
      }
    } catch (err) {
      console.error('    Europe PMC (title) failed:', err);
    }

    // 3e. Try DBLP title search
    try {
      console.log(`    闂?DBLP (title)...`);
      const response = await retryFetch(
        `https://dblp.org/search/publ/api?q=${encodeURIComponent(title)}&format=json&h=3`,
        {}
      );
      if (response.ok) {
        const data = await response.json();
        if (data.result?.hits?.hit && data.result.hits.hit.length > 0) {
          for (const hit of data.result.hits.hit) {
            const paperTitle = hit.info?.title || '';
            const similarity = titleSimilarity(title, paperTitle);
            console.log(`      - "${paperTitle}" (similarity: ${(similarity * 100).toFixed(0)}%)`);
            if (similarity > 0.6) {
              console.log(`  闂?Found via DBLP title match`);
              return {
                exists: true,
                metadata: {
                  title: paperTitle,
                  authors: hit.info?.authors?.author || [],
                  year: hit.info?.year,
                  venue: hit.info?.venue
                },
                doi: hit.info?.doi,
                sourceUrl: hit.info?.url || (hit.info?.doi ? `https://doi.org/${hit.info.doi}` : undefined)
              };
            }
          }
        }
      }
    } catch (err) {
      console.error('    闂?DBLP (title) failed:', err);
    }

    console.log(`  闂?Title search failed, trying author+year...`);
  }

  // ========================================
  // STRATEGY 4: Last resort - author + year search
  // ========================================
  if (authorYear) {
    console.log(`  [Strategy 4] Using author+year: ${authorYear.author} ${authorYear.year}`);

    try {
      const query = `${authorYear.author} ${authorYear.year}`;
      console.log(`    闂?Semantic Scholar (author+year)...`);
      const response = await retryFetch(
        `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&year=${authorYear.year}&limit=5&fields=title,abstract,authors,year,paperId,fieldsOfStudy,externalIds`,
        { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' } }
      );
      if (response.ok) {
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          // Find paper with matching author surname and year
          for (const paper of data.data) {
            const hasMatchingAuthor = paper.authors?.some((a: any) =>
              a.name?.toLowerCase().includes(authorYear.author.toLowerCase())
            );
            if (hasMatchingAuthor && paper.year === parseInt(authorYear.year)) {
              console.log(`  闂?Found via author+year: ${paper.title}`);
              return {
                exists: true,
                metadata: paper,
                doi: paper.externalIds?.DOI,
                sourceUrl: paper.url || (paper.externalIds?.DOI ? `https://doi.org/${paper.externalIds.DOI}` : undefined)
              };
            }
          }
          // If no exact match, return the first result from that year
          const firstMatch = data.data.find((p: any) => p.year === parseInt(authorYear.year));
          if (firstMatch) {
            console.log(`  闂?Found via year match: ${firstMatch.title}`);
            return {
              exists: true,
              metadata: firstMatch,
              doi: firstMatch.externalIds?.DOI
            };
          }
        }
      }
    } catch (err) {
      console.error('    闂?Semantic Scholar (author+year) failed:', err);
    }

    try {
      const query = `${authorYear.author} ${authorYear.year} ${title || ""}`.trim();
      console.log(`    OpenAlex (author+year)...`);
      const response = await retryFetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(query)}&filter=from_publication_date:${authorYear.year}-01-01,to_publication_date:${authorYear.year}-12-31&per-page=5`,
        { headers: userAgent }
      );
      if (response.ok) {
        const data = await response.json();
        for (const work of data.results || []) {
          const paperTitle = work.display_name || "";
          const authors = work.authorships?.map((a: any) => a.author?.display_name || "").join(" ").toLowerCase() || "";
          if (authors.includes(authorYear.author.toLowerCase())) {
            console.log(`  Found via OpenAlex author+year: ${paperTitle}`);
            return {
              exists: true,
              metadata: {
                title: paperTitle,
                abstract: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index) : "",
                authors: work.authorships?.map((a: any) => ({ name: a.author?.display_name })).filter((a: any) => a.name) || [],
                year: work.publication_year,
                fieldsOfStudy: (work.concepts || []).map((c: any) => c.display_name).filter(Boolean),
                url: work.doi || work.id,
              },
              doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
              sourceUrl: work.doi || work.id,
            };
          }
        }
      }
    } catch (err) {
      console.error('    OpenAlex (author+year) failed:', err);
    }
  }

  // ========================================
  // All strategies failed
  // ========================================
  console.log(`  闂?Citation not found in any database`);
  return {
    exists: false,
    metadata: null,
    reason: `Citation not found after checking configured authoritative sources: arXiv, DOI/CrossRef, OpenAlex, Semantic Scholar, CrossRef title search, Europe PMC, DBLP, and author-year search.`
  };
}

// Calculate keyword-based similarity
function calculateKeywordSimilarity(claim: string, abstract: string): number {
  const normalize = (s: string) => s.toLowerCase().replace(/[^\w\s]/g, '');
  const claimWords = new Set(
    normalize(claim).split(/\s+/).filter(w => w.length > 3)
  );
  const abstractWords = new Set(
    normalize(abstract).split(/\s+/).filter(w => w.length > 3)
  );

  const intersection = new Set([...claimWords].filter(w => abstractWords.has(w)));
  const union = new Set([...claimWords, ...abstractWords]);

  return union.size > 0 ? intersection.size / union.size : 0;
}

// Check if paper is relevant for cross-disciplinary research
function checkCrossDisciplinaryRelevance(
  paperFields: string[],
  ideaTitle?: string
): boolean {
  if (!ideaTitle) return false;

  const crossDisciplinaryKeywords = [
    'cross-modal', 'multi-modal', 'multimodal', 'interdisciplinary',
    'cross-disciplinary', 'transfer', 'application', 'inspired by',
    'adapted from', 'apply', 'extend'
  ];

  const ideaLower = ideaTitle.toLowerCase();
  const hasCrossDisciplinaryIntent = crossDisciplinaryKeywords.some(
    kw => ideaLower.includes(kw)
  );

  if (hasCrossDisciplinaryIntent && paperFields && paperFields.length > 0) {
    const relatedFields = [
      'Computer Science', 'Engineering', 'Mathematics', 'Physics',
      'Biology', 'Medicine', 'Chemistry', 'Materials Science'
    ];
    return paperFields.some(field =>
      relatedFields.some(rf => field.includes(rf))
    );
  }

  return false;
}

// Normalize support level to 0-1 range
function normalizeSupportLevel(rawScore: number): number {
  return Math.min(1.0, Math.max(0.0, rawScore));
}

function generateSessionId(): string {
  return `EVD-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function generateCitationId(index: number): string {
  return `CIT-${String(index + 1).padStart(3, "0")}`;
}

// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?External APIs 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻?

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  score: number;
  provider?: string;
  providers?: string[];
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  authors?: string[];
  year?: number;
  venue?: string;
  pdf_url?: string;
  canonical_id?: string;
}

interface LiteratureProviderObservation {
  status: "FOUND" | "NOT_FOUND" | "ERROR";
  checked_at: string;
  query?: string;
  url?: string;
  error?: string;
}

interface LiteratureDownloadAttempt {
  url: string;
  status: "SUCCESS" | "FAILED";
  attempted_at: string;
  error?: string;
  fulltext_path?: string;
}

interface LiteratureRegistryRecord {
  canonical_id: string;
  title: string;
  normalized_title: string;
  authors: string[];
  year?: number;
  venue?: string;
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  urls: string[];
  pdf_urls: string[];
  providers: Record<string, LiteratureProviderObservation>;
  search_queries: string[];
  download_attempts: LiteratureDownloadAttempt[];
  fulltext_path?: string;
  fulltext_sha256?: string;
  identity_conflicts?: Array<{
    detected_at: string;
    reason: string;
    fulltext_path?: string;
    url?: string;
  }>;
  created_at: string;
  updated_at: string;
}

interface LiteratureSearchRun {
  session_id?: string;
  query: string;
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  canonical_ids: string[];
  provider_results: Record<string, string[]>;
  searched_at: string;
}

interface PaperIdentityInput {
  title?: string;
  doi?: string;
  arxiv_id?: string;
  pmid?: string;
  pmcid?: string;
  year?: number;
}

const LITERATURE_REGISTRY_PATH = "C:\\Users\\David\\.openclaw\\workspace\\literature_registry.jsonl";
const LITERATURE_SEARCH_RUNS_PATH = "C:\\Users\\David\\.openclaw\\workspace\\literature_search_runs.jsonl";

function normalizeDoi(value?: string): string | undefined {
  const doi = String(value || "")
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi\s*:\s*/i, "")
    .trim()
    .replace(/[),.;]+$/, "");
  return doi ? doi.toLowerCase() : undefined;
}

function normalizeArxiv(value?: string): string | undefined {
  const match = String(value || "").match(
    /(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?/i,
  );
  return match?.[1]?.toLowerCase();
}

function preferredDoi(...values: Array<string | undefined>): string | undefined {
  const dois = uniqueNonEmpty(values.map(normalizeDoi));
  return dois.find(doi => !doi.startsWith("10.48550/arxiv.")) || dois[0];
}

function stableTextHash(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function canonicalIdForPaper(paper: PaperIdentityInput): string {
  const doi = normalizeDoi(paper.doi);
  const arxivId = normalizeArxiv(paper.arxiv_id || doi);
  if (doi && !doi.startsWith("10.48550/arxiv.")) return `doi:${doi}`;
  if (arxivId) return `arxiv:${arxivId}`;
  if (doi) return `doi:${doi}`;
  if (paper.pmid) return `pmid:${String(paper.pmid).trim()}`;
  if (paper.pmcid) return `pmcid:${String(paper.pmcid).replace(/^PMC/i, "").trim()}`;
  const normalizedTitle = normalizeTitleForMatch(String(paper.title || ""));
  return `title:${stableTextHash(normalizedTitle)}`;
}

function paperIdentityConflict(
  left: PaperIdentityInput,
  right: PaperIdentityInput,
): string | null {
  const leftDoi = normalizeDoi(left.doi);
  const rightDoi = normalizeDoi(right.doi);
  if (leftDoi && rightDoi && leftDoi !== rightDoi) {
    return `DOI conflict: ${leftDoi} != ${rightDoi}`;
  }

  const leftArxiv = normalizeArxiv(left.arxiv_id || leftDoi);
  const rightArxiv = normalizeArxiv(right.arxiv_id || rightDoi);
  if (leftArxiv && rightArxiv && leftArxiv !== rightArxiv) {
    return `arXiv conflict: ${leftArxiv} != ${rightArxiv}`;
  }

  if (left.pmid && right.pmid && String(left.pmid) !== String(right.pmid)) {
    return `PMID conflict: ${left.pmid} != ${right.pmid}`;
  }
  if (left.pmcid && right.pmcid) {
    const leftPmcid = String(left.pmcid).replace(/^PMC/i, "");
    const rightPmcid = String(right.pmcid).replace(/^PMC/i, "");
    if (leftPmcid !== rightPmcid) return `PMCID conflict: ${leftPmcid} != ${rightPmcid}`;
  }
  return null;
}

function hasStrongPaperIdentity(paper: PaperIdentityInput): boolean {
  return Boolean(
    normalizeDoi(paper.doi)
    || normalizeArxiv(paper.arxiv_id || paper.doi)
    || paper.pmid
    || paper.pmcid
  );
}

function uniqueNonEmpty(values: Array<string | undefined>): string[] {
  return [...new Set(values.map(value => String(value || "").trim()).filter(Boolean))];
}

function papersReferToSameWork(
  left: PaperIdentityInput,
  right: PaperIdentityInput,
): boolean {
  if (paperIdentityConflict(left, right)) return false;
  const leftDoi = normalizeDoi(left.doi);
  const rightDoi = normalizeDoi(right.doi);
  if (leftDoi && rightDoi && leftDoi === rightDoi) return true;
  const leftArxiv = normalizeArxiv(left.arxiv_id || leftDoi);
  const rightArxiv = normalizeArxiv(right.arxiv_id || rightDoi);
  if (leftArxiv && rightArxiv) return leftArxiv === rightArxiv;
  if (left.pmid && right.pmid) return String(left.pmid) === String(right.pmid);
  if (left.pmcid && right.pmcid) {
    return String(left.pmcid).replace(/^PMC/i, "") === String(right.pmcid).replace(/^PMC/i, "");
  }
  // Never bridge two independently identified records using title alone.
  // A later provider result carrying both identifiers can safely connect them.
  if (hasStrongPaperIdentity(left) && hasStrongPaperIdentity(right)) return false;
  const leftTitle = normalizeTitleForMatch(String(left.title || ""));
  const rightTitle = normalizeTitleForMatch(String(right.title || ""));
  if (!leftTitle || !rightTitle) return false;
  const yearsCompatible = !left.year || !right.year || Number(left.year) === Number(right.year);
  return yearsCompatible && (leftTitle === rightTitle || titleSimilarity(leftTitle, rightTitle) >= 0.94);
}

function mergeRegistryRecords(
  target: LiteratureRegistryRecord,
  incoming: LiteratureRegistryRecord,
): LiteratureRegistryRecord {
  const identityConflict = paperIdentityConflict(target, incoming);
  if (identityConflict) {
    throw new Error(`REGISTRY_IDENTITY_CONFLICT: ${identityConflict}`);
  }
  const mergedDoi = preferredDoi(target.doi, incoming.doi);
  const mergedArxiv = normalizeArxiv(target.arxiv_id || incoming.arxiv_id || target.doi || incoming.doi);
  const merged: LiteratureRegistryRecord = {
    ...target,
    canonical_id: canonicalIdForPaper({
      title: target.title.length >= incoming.title.length ? target.title : incoming.title,
      doi: mergedDoi,
      arxiv_id: mergedArxiv,
      pmid: target.pmid || incoming.pmid,
      pmcid: target.pmcid || incoming.pmcid,
      year: target.year || incoming.year,
    }),
    title: target.title.length >= incoming.title.length ? target.title : incoming.title,
    normalized_title: "",
    authors: uniqueNonEmpty([...target.authors, ...incoming.authors]),
    year: target.year || incoming.year,
    venue: target.venue && target.venue !== "arXiv" ? target.venue : (incoming.venue || target.venue),
    doi: mergedDoi,
    arxiv_id: mergedArxiv,
    pmid: target.pmid || incoming.pmid,
    pmcid: target.pmcid || incoming.pmcid,
    urls: uniqueNonEmpty([...target.urls, ...incoming.urls]),
    pdf_urls: uniqueNonEmpty([...target.pdf_urls, ...incoming.pdf_urls]),
    providers: { ...target.providers, ...incoming.providers },
    search_queries: uniqueNonEmpty([...target.search_queries, ...incoming.search_queries]).slice(-30),
    download_attempts: [...target.download_attempts, ...incoming.download_attempts].slice(-80),
    fulltext_path: target.fulltext_path || incoming.fulltext_path,
    fulltext_sha256: target.fulltext_sha256 || incoming.fulltext_sha256,
    identity_conflicts: [...(target.identity_conflicts || []), ...(incoming.identity_conflicts || [])].slice(-40),
    created_at: target.created_at < incoming.created_at ? target.created_at : incoming.created_at,
    updated_at: target.updated_at > incoming.updated_at ? target.updated_at : incoming.updated_at,
  };
  merged.normalized_title = normalizeTitleForMatch(merged.title);
  return merged;
}

function compactLiteratureRegistry(records: LiteratureRegistryRecord[]): LiteratureRegistryRecord[] {
  const compacted: LiteratureRegistryRecord[] = [];
  for (const record of records) {
    const existingIndex = compacted.findIndex(existing => papersReferToSameWork(existing, record));
    if (existingIndex >= 0) {
      compacted[existingIndex] = mergeRegistryRecords(compacted[existingIndex], record);
    } else {
      compacted.push(record);
    }
  }
  return compacted;
}

async function loadLiteratureRegistry(): Promise<LiteratureRegistryRecord[]> {
  const { readFile, writeFile } = await import("fs/promises");
  try {
    const content = await readFile(LITERATURE_REGISTRY_PATH, "utf-8");
    const records = content
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line))
      .filter(record => record?.canonical_id && record?.title);
    const compacted = compactLiteratureRegistry(records);
    if (compacted.length !== records.length) {
      await writeFile(
        LITERATURE_REGISTRY_PATH,
        `${compacted.sort((left, right) => left.canonical_id.localeCompare(right.canonical_id)).map(record => JSON.stringify(record)).join("\n")}\n`,
        "utf-8",
      );
    }
    return compacted;
  } catch {
    return [];
  }
}

async function saveLiteratureRegistry(records: LiteratureRegistryRecord[]): Promise<void> {
  const { mkdir, writeFile } = await import("fs/promises");
  const { dirname } = await import("path");
  await mkdir(dirname(LITERATURE_REGISTRY_PATH), { recursive: true });
  const compacted = compactLiteratureRegistry(records)
    .sort((left, right) => left.canonical_id.localeCompare(right.canonical_id))
    .map(record => JSON.stringify(record))
    .join("\n");
  await writeFile(LITERATURE_REGISTRY_PATH, compacted ? `${compacted}\n` : "", "utf-8");
}

async function recordLiteratureSearchRun(run: {
  session_id: string;
  query: string;
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  canonical_ids: string[];
  provider_results: Record<string, string[]>;
}): Promise<void> {
  const { mkdir, readFile, writeFile } = await import("fs/promises");
  const { dirname } = await import("path");
  await mkdir(dirname(LITERATURE_SEARCH_RUNS_PATH), { recursive: true });
  let lines: string[] = [];
  try {
    lines = (await readFile(LITERATURE_SEARCH_RUNS_PATH, "utf-8")).split(/\r?\n/).filter(Boolean);
  } catch {}
  lines.push(JSON.stringify({ ...run, searched_at: new Date().toISOString() }));
  await writeFile(LITERATURE_SEARCH_RUNS_PATH, `${lines.slice(-200).join("\n")}\n`, "utf-8");
}

async function loadLiteratureSearchRuns(): Promise<LiteratureSearchRun[]> {
  const { readFile } = await import("fs/promises");
  try {
    return (await readFile(LITERATURE_SEARCH_RUNS_PATH, "utf-8"))
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line))
      .filter(run => run?.query && run?.searched_at);
  } catch {
    return [];
  }
}

function registryRecordToSearchResult(record: LiteratureRegistryRecord): SearchResult {
  const providers = Object.entries(record.providers)
    .filter(([, observation]) => observation.status === "FOUND")
    .map(([provider]) => provider);
  return {
    title: record.title,
    url: record.urls[0] || (record.doi ? `https://doi.org/${record.doi}` : ""),
    snippet: [record.authors.join(", "), record.venue, record.year].filter(Boolean).join(" "),
    score: Math.min(1, 0.55 + providers.length * 0.08),
    provider: providers[0],
    providers,
    doi: record.doi,
    arxiv_id: record.arxiv_id,
    pmid: record.pmid,
    pmcid: record.pmcid,
    authors: record.authors,
    year: record.year,
    venue: record.venue,
    pdf_url: record.pdf_urls[0],
    canonical_id: record.canonical_id,
  };
}

function mergeSearchResult(target: SearchResult, incoming: SearchResult): SearchResult {
  const providers = uniqueNonEmpty([
    ...(target.providers || []),
    target.provider,
    ...(incoming.providers || []),
    incoming.provider,
  ]);
  return {
    ...target,
    title: target.title.length >= incoming.title.length ? target.title : incoming.title,
    url: target.url || incoming.url,
    snippet: target.snippet.length >= incoming.snippet.length ? target.snippet : incoming.snippet,
    score: Math.max(target.score || 0, incoming.score || 0),
    provider: providers[0],
    providers,
    doi: preferredDoi(target.doi, incoming.doi),
    arxiv_id: normalizeArxiv(target.arxiv_id || incoming.arxiv_id || target.doi || incoming.doi),
    pmid: target.pmid || incoming.pmid,
    pmcid: target.pmcid || incoming.pmcid,
    authors: uniqueNonEmpty([...(target.authors || []), ...(incoming.authors || [])]),
    year: target.year || incoming.year,
    venue: target.venue || incoming.venue,
    pdf_url: target.pdf_url || incoming.pdf_url,
  };
}

async function persistSearchResults(
  sessionId: string,
  query: string,
  results: SearchResult[],
  providersTried: string[],
  providersSucceeded: string[],
  errors: string[],
): Promise<SearchResult[]> {
  const registry = await loadLiteratureRegistry();
  const now = new Date().toISOString();
  const canonicalResults: SearchResult[] = [];

  for (const result of results) {
    let record = registry.find(existing => papersReferToSameWork(existing, result));
    if (!record) {
      record = {
        canonical_id: canonicalIdForPaper(result),
        title: result.title,
        normalized_title: normalizeTitleForMatch(result.title),
        authors: [],
        urls: [],
        pdf_urls: [],
        providers: {},
        search_queries: [],
        download_attempts: [],
        created_at: now,
        updated_at: now,
      };
      registry.push(record);
    }

    record.title = result.title.length >= record.title.length ? result.title : record.title;
    record.normalized_title = normalizeTitleForMatch(record.title);
    record.authors = uniqueNonEmpty([...record.authors, ...(result.authors || [])]);
    record.year = record.year || result.year;
    record.venue = record.venue || result.venue;
    record.doi = preferredDoi(record.doi, result.doi);
    record.arxiv_id = normalizeArxiv(record.arxiv_id || result.arxiv_id || record.doi || result.doi);
    record.pmid = record.pmid || result.pmid;
    record.pmcid = record.pmcid || result.pmcid;
    record.urls = uniqueNonEmpty([...record.urls, result.url]);
    record.pdf_urls = uniqueNonEmpty([...record.pdf_urls, result.pdf_url]);
    record.search_queries = uniqueNonEmpty([...record.search_queries, query]).slice(-30);
    record.updated_at = now;
    for (const provider of uniqueNonEmpty([...(result.providers || []), result.provider])) {
      record.providers[provider] = {
        status: "FOUND",
        checked_at: now,
        query,
        url: result.url || undefined,
      };
    }
    result.canonical_id = record.canonical_id;
    result.providers = Object.keys(record.providers).filter(provider => record?.providers[provider]?.status === "FOUND");
    canonicalResults.push(result);
  }

  await saveLiteratureRegistry(registry);
  await recordLiteratureSearchRun({
    session_id: sessionId,
    query,
    providers_tried: providersTried,
    providers_succeeded: providersSucceeded,
    errors,
    canonical_ids: uniqueNonEmpty(canonicalResults.map(result => result.canonical_id)),
    provider_results: Object.fromEntries(
      providersTried.map(provider => [
        provider,
        uniqueNonEmpty(
          canonicalResults
            .filter(result => result.providers?.includes(provider))
            .map(result => result.canonical_id),
        ),
      ]),
    ),
  });
  return canonicalResults;
}

async function registerResolvedCitation(citedSource: string, metadata: any): Promise<LiteratureRegistryRecord> {
  const registry = await loadLiteratureRegistry();
  const now = new Date().toISOString();
  const candidate: SearchResult = {
    title: String(metadata?.title || extractTitle(citedSource) || citedSource).trim(),
    url: String(metadata?.url || sourceUrlFromText(citedSource) || ""),
    snippet: String(metadata?.abstract || ""),
    score: 1,
    provider: "CitationResolver",
    doi: normalizeDoi(metadata?.doi || extractDOI(citedSource)),
    arxiv_id: normalizeArxiv(
      metadata?.externalIds?.ArXiv
      || metadata?.external_ids?.ArXiv
      || metadata?.arxiv_id
      || extractArxivId(citedSource),
    ),
    pmid: metadata?.pmid,
    pmcid: metadata?.pmcid,
    authors: uniqueNonEmpty((metadata?.authors || []).map((author: any) => typeof author === "string" ? author : author?.name)),
    year: Number(metadata?.year) || undefined,
    venue: metadata?.venue || metadata?.journal || undefined,
    pdf_url: metadata?.openAccessPdf?.url
      || metadata?.best_oa_location?.pdf_url
      || metadata?.primary_location?.pdf_url
      || undefined,
  };

  let record = registry.find(existing => papersReferToSameWork(existing, candidate));
  if (!record) {
    record = {
      canonical_id: canonicalIdForPaper(candidate),
      title: candidate.title,
      normalized_title: normalizeTitleForMatch(candidate.title),
      authors: [],
      urls: [],
      pdf_urls: [],
      providers: {},
      search_queries: [],
      download_attempts: [],
      created_at: now,
      updated_at: now,
    };
    registry.push(record);
  }
  record.title = candidate.title.length >= record.title.length ? candidate.title : record.title;
  record.normalized_title = normalizeTitleForMatch(record.title);
  record.authors = uniqueNonEmpty([...record.authors, ...(candidate.authors || [])]);
  record.year = record.year || candidate.year;
  record.venue = record.venue || candidate.venue;
  record.doi = preferredDoi(record.doi, candidate.doi);
  record.arxiv_id = normalizeArxiv(record.arxiv_id || candidate.arxiv_id || record.doi || candidate.doi);
  record.pmid = record.pmid || candidate.pmid;
  record.pmcid = record.pmcid || candidate.pmcid;
  record.urls = uniqueNonEmpty([...record.urls, candidate.url, sourceUrlFromText(citedSource)]);
  record.pdf_urls = uniqueNonEmpty([...record.pdf_urls, candidate.pdf_url]);
  record.providers.CitationResolver = {
    status: "FOUND",
    checked_at: now,
    url: candidate.url || undefined,
  };
  record.updated_at = now;
  await saveLiteratureRegistry(registry);
  return record;
}

async function sleep(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  maxRetries = 1,
  timeoutMs = 8000
): Promise<Response> {
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
        return response;
      }

      lastError = new Error(`HTTP ${response.status}`);
    } catch (err: any) {
      lastError = err;
    }

    if (attempt < maxRetries) {
      await sleep(700 * Math.pow(2, attempt));
    }
  }

  throw lastError;
}

function abstractFromOpenAlex(invertedIndex: Record<string, number[]>): string {
  const words: Array<{ word: string; position: number }> = [];
  for (const [word, positions] of Object.entries(invertedIndex || {})) {
    for (const position of positions) {
      words.push({ word, position });
    }
  }
  return words
    .sort((a, b) => a.position - b.position)
    .map((item) => item.word)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

async function searchLiteratureDetailed(sessionId: string, query: string, topK = 10): Promise<{
  results: SearchResult[];
  providers_tried: string[];
  providers_succeeded: string[];
  errors: string[];
  cache_hit: boolean;
}> {
  const registry = await loadLiteratureRegistry();
  const runs = await loadLiteratureSearchRuns();
  const normalizedQuery = query.trim().toLowerCase().replace(/\s+/g, " ");
  const cachedRun = [...runs].reverse().find(run =>
    run.session_id === sessionId
    &&
    run.query.trim().toLowerCase().replace(/\s+/g, " ") === normalizedQuery
    && run.canonical_ids?.length > 0,
  );
  if (cachedRun) {
    const cachedResults = cachedRun.canonical_ids
      .map(canonicalId => registry.find(record => record.canonical_id === canonicalId))
      .filter(Boolean)
      .map(record => registryRecordToSearchResult(record as LiteratureRegistryRecord))
      .slice(0, topK);
    if (cachedResults.length > 0) {
      return {
        results: cachedResults,
        providers_tried: cachedRun.providers_tried,
        providers_succeeded: cachedRun.providers_succeeded,
        errors: cachedRun.errors,
        cache_hit: true,
      };
    }
  }

  const rawResults: SearchResult[] = [];

  const providers = [
    { name: "arXiv", run: () => arxivSearch(query, topK) },
    { name: "PubMed", run: () => pubMedSearch(query, topK) },
    { name: "Semantic Scholar", run: () => semanticScholarSearch(query, topK) },
    { name: "OpenAlex", run: () => openAlexSearch(query, topK) },
    { name: "CrossRef", run: () => crossRefSearch(query, topK) },
    { name: "Europe PMC", run: () => europePmcSearch(query, topK) },
    { name: "DBLP", run: () => dblpSearch(query, topK) },
  ];

  const settled = await Promise.allSettled(providers.map(async provider => ({
    name: provider.name,
    results: await provider.run(),
  })));

  const providersSucceeded: string[] = [];
  const errors: string[] = [];

  settled.forEach((result, index) => {
    const providerName = providers[index].name;
    if (result.status === "fulfilled") {
      providersSucceeded.push(providerName);
      rawResults.push(...result.value.results.map(item => ({
        ...item,
        provider: item.provider || providerName,
        providers: uniqueNonEmpty([...(item.providers || []), item.provider || providerName]),
      })));
    } else {
      errors.push(`${providerName}: ${result.reason?.message || String(result.reason)}`);
    }
  });

  const merged: SearchResult[] = [];
  for (const result of rawResults) {
    const existingIndex = merged.findIndex(existing => papersReferToSameWork(existing, result));
    if (existingIndex >= 0) {
      merged[existingIndex] = mergeSearchResult(merged[existingIndex], result);
    } else if (normalizeTitleForMatch(result.title)) {
      merged.push(result);
    }
  }
  const persisted = await persistSearchResults(
    sessionId,
    query,
    merged,
    providers.map(provider => provider.name),
    providersSucceeded,
    errors,
  );

  return {
    results: persisted
      .sort((left, right) => (right.providers?.length || 0) - (left.providers?.length || 0) || right.score - left.score)
      .slice(0, topK),
    providers_tried: providers.map(p => p.name),
    providers_succeeded: providersSucceeded,
    errors,
    cache_hit: false,
  };
}

async function arxivSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=0&max_results=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0" },
  }, 1, 10000);
  if (!resp.ok) throw new Error(`arXiv API error: ${resp.status}`);
  const xml = await resp.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  return entries.map((match) => {
    const entry = match[1];
    const idUrl = entry.match(/<id>(.*?)<\/id>/s)?.[1]?.trim() || "";
    const arxivId = idUrl.match(/(\d{4}\.\d{4,5})(?:v\d+)?$/)?.[1] || "";
    const title = entry.match(/<title>(.*?)<\/title>/s)?.[1]?.replace(/\s+/g, " ").trim() || "(No title)";
    const snippet = entry.match(/<summary>(.*?)<\/summary>/s)?.[1]?.replace(/\s+/g, " ").trim() || title;
    const authors = [...entry.matchAll(/<author>[\s\S]*?<name>(.*?)<\/name>[\s\S]*?<\/author>/g)]
      .map(author => author[1].replace(/\s+/g, " ").trim());
    const published = entry.match(/<published>(\d{4})-/)?.[1];
    return {
      title,
      url: arxivId ? `https://arxiv.org/abs/${arxivId}` : idUrl,
      snippet,
      score: 0.8,
      provider: "arXiv",
      arxiv_id: arxivId || undefined,
      authors,
      year: published ? Number(published) : undefined,
      venue: "arXiv",
      pdf_url: arxivId ? `https://arxiv.org/pdf/${arxivId}.pdf` : undefined,
    };
  });
}

async function pubMedSearch(query: string, topK: number): Promise<SearchResult[]> {
  const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&retmode=json&retmax=${topK}&term=${encodeURIComponent(query)}`;
  const searchResp = await fetchWithRetry(searchUrl, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" },
  }, 1, 10000);
  if (!searchResp.ok) throw new Error(`PubMed search error: ${searchResp.status}`);
  const ids = (await searchResp.json())?.esearchresult?.idlist || [];
  if (ids.length === 0) return [];
  const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(",")}`;
  const summaryResp = await fetchWithRetry(summaryUrl, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" },
  }, 1, 10000);
  if (!summaryResp.ok) throw new Error(`PubMed summary error: ${summaryResp.status}`);
  const data = await summaryResp.json();
  return ids.map((pmid: string) => {
    const item = data?.result?.[pmid] || {};
    const doi = (item.articleids || []).find((id: any) => id.idtype === "doi")?.value;
    const pmcid = (item.articleids || []).find((id: any) => id.idtype === "pmc")?.value;
    return {
      title: item.title || "(No title)",
      url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      snippet: [item.sortfirstauthor, item.fulljournalname, item.pubdate].filter(Boolean).join(" "),
      score: 0.75,
      provider: "PubMed",
      doi,
      pmid,
      pmcid,
      authors: uniqueNonEmpty((item.authors || []).map((author: any) => author?.name)),
      year: Number(String(item.pubdate || "").match(/\d{4}/)?.[0]) || undefined,
      venue: item.fulljournalname || item.source || undefined,
      pdf_url: pmcid ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${pmcid}/pdf/` : undefined,
    };
  });
}

async function fetchArxivMetadata(arxivId: string, _retryFetch: (url: string, options: any, maxRetries?: number) => Promise<Response>): Promise<any | null> {
  const apiUrl = `https://export.arxiv.org/api/query?id_list=${arxivId}&max_results=1`;
  const headers = { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' };

  const stripHtml = (value: string) => value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  const fetchExportApi = async () => {
    const response = await fetchWithRetry(apiUrl, { headers }, 0, 6000);
    if (response.ok) {
      const xmlText = await response.text();
      const entryMatch = xmlText.match(/<entry>([\s\S]*?)<\/entry>/);
      if (entryMatch) {
        const entryXml = entryMatch[1];
        const titleMatch = entryXml.match(/<title>(.*?)<\/title>/s);
        const abstractMatch = entryXml.match(/<summary>(.*?)<\/summary>/s);
        const authorMatch = entryXml.matchAll(/<name>(.*?)<\/name>/g);
        const publishedMatch = entryXml.match(/<published>(.*?)<\/published>/);

        return {
          title: titleMatch ? titleMatch[1].trim().replace(/\s+/g, ' ') : '',
          abstract: abstractMatch ? abstractMatch[1].trim().replace(/\s+/g, ' ') : '',
          authors: Array.from(authorMatch, m => ({ name: m[1].trim() })),
          year: publishedMatch ? parseInt(publishedMatch[1].substring(0, 4)) : null,
          externalIds: { ArXiv: arxivId },
          url: `https://arxiv.org/abs/${arxivId}`,
        };
      }
    }
    return null;
  };

  const fetchAbsPage = async () => {
    const response = await fetchWithRetry(`https://arxiv.org/abs/${arxivId}`, { headers }, 0, 6000);
    if (response.ok) {
      const html = await response.text();
      const titleMatch =
        html.match(/<meta\s+name="citation_title"\s+content="([^"]+)"/i) ||
        html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i) ||
        html.match(/<h1 class="title[^"]*">\s*<span[^>]*>Title:<\/span>\s*([^<]+)<\/h1>/i);
      const abstractMatch =
        html.match(/<meta\s+name="citation_abstract"\s+content="([^"]+)"/i) ||
        html.match(/<blockquote class="abstract[^"]*">[\s\S]*?<span[^>]*>Abstract:<\/span>([\s\S]*?)<\/blockquote>/i);
      const authorMatches = Array.from(html.matchAll(/<meta\s+name="citation_author"\s+content="([^"]+)"/gi));
      const dateMatch = html.match(/<meta\s+name="citation_date"\s+content="(\d{4})\//i);

      return {
        title: titleMatch ? stripHtml(titleMatch[1]) : '',
        abstract: abstractMatch ? stripHtml(abstractMatch[1]) : '',
        authors: authorMatches.map(m => ({ name: stripHtml(m[1]) })),
        year: dateMatch ? parseInt(dateMatch[1]) : null,
        externalIds: { ArXiv: arxivId },
        url: `https://arxiv.org/abs/${arxivId}`,
      };
    }
    return null;
  };

  const attempts = [
    fetchAbsPage().catch((err) => {
      console.error('    arXiv abs page failed:', err);
      return null;
    }),
    fetchExportApi().catch((err) => {
      console.error('    arXiv export API failed:', err);
      return null;
    }),
  ];

  const firstValid = await new Promise<any | null>((resolve) => {
    let pending = attempts.length;
    let resolved = false;
    const finish = (metadata: any | null) => {
      if (!resolved && metadata?.title) {
        resolved = true;
        resolve(metadata);
      }
    };

    for (const attempt of attempts) {
      attempt
        .then(finish)
        .finally(() => {
          pending -= 1;
          if (!resolved && pending === 0) {
            resolved = true;
            resolve(null);
          }
        });
    }

    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    }, 7000);
  });

  if (firstValid) {
    return firstValid;
  }

  return null;
}

async function searchLiterature(query: string, topK = 3): Promise<SearchResult[]> {
  const detailed = await searchLiteratureDetailed(
    currentSession?.session_id || generateSessionId(),
    query,
    topK,
  );

  return detailed.results.length > 0
    ? detailed.results.slice(0, topK)
    : [{ title: "(Search unavailable)", url: "", snippet: "", score: 0.1 }];
}

async function crossRefSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0" },
  });

  if (!resp.ok) throw new Error(`CrossRef API error: ${resp.status}`);

  const data = await resp.json();
  const items = data.message?.items ?? [];

  return items.map((item: any) => ({
    title: item.title?.[0] ?? "(No title)",
    url: item.DOI ? `https://doi.org/${item.DOI}` : "",
    snippet: item.abstract ?? item.title?.[0] ?? "",
    score: item.score ?? 0.5,
    provider: "CrossRef",
    doi: item.DOI,
    authors: uniqueNonEmpty((item.author || []).map((author: any) => [author?.given, author?.family].filter(Boolean).join(" "))),
    year: Number(item.published?.["date-parts"]?.[0]?.[0] || item.issued?.["date-parts"]?.[0]?.[0]) || undefined,
    venue: item["container-title"]?.[0] || item.publisher || undefined,
    pdf_url: (item.link || []).find((link: any) => /pdf/i.test(link?.["content-type"] || ""))?.URL,
  }));
}

async function semanticScholarSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=${topK}&fields=title,abstract,url,citationCount,externalIds,authors,year,venue,openAccessPdf`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0" },
  });

  if (!resp.ok) throw new Error(`Semantic Scholar API error: ${resp.status}`);

  const data = await resp.json();
  const papers = data.data ?? [];

  return papers.map((paper: any) => ({
    title: paper.title ?? "(No title)",
    url: paper.url ?? "",
    snippet: paper.abstract ?? paper.title ?? "",
    score: Math.min(1.0, (paper.citationCount ?? 0) / 100),
    provider: "Semantic Scholar",
    doi: paper.externalIds?.DOI,
    arxiv_id: paper.externalIds?.ArXiv,
    authors: uniqueNonEmpty((paper.authors || []).map((author: any) => author?.name)),
    year: Number(paper.year) || undefined,
    venue: paper.venue || undefined,
    pdf_url: paper.openAccessPdf?.url,
  }));
}


async function openAlexSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0 (mailto:12312405@mail.sustech.edu.cn)" },
  });
  if (!resp.ok) throw new Error(`OpenAlex API error: ${resp.status}`);
  const data = await resp.json();
  const works = data.results ?? [];
  return works.map((work: any) => ({
    title: work.display_name ?? "(No title)",
    url: work.doi ? work.doi : (work.id ?? ""),
    snippet: work.abstract_inverted_index ? abstractFromOpenAlex(work.abstract_inverted_index).slice(0, 500) : (work.display_name ?? ""),
    score: work.relevance_score ? Math.min(1.0, work.relevance_score / 1000) : 0.5,
    provider: "OpenAlex",
    doi: work.doi ? String(work.doi).replace(/^https:\/\/doi\.org\//i, "") : undefined,
    authors: uniqueNonEmpty((work.authorships || []).map((authorship: any) => authorship?.author?.display_name)),
    year: Number(work.publication_year) || undefined,
    venue: work.primary_location?.source?.display_name || undefined,
    pdf_url: work.best_oa_location?.pdf_url || work.primary_location?.pdf_url || undefined,
    arxiv_id: work.ids?.arxiv ? normalizeArxiv(work.ids.arxiv) : undefined,
  }));
}

async function europePmcSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(query)}&format=json&pageSize=${topK}`;
  const resp = await fetchWithRetry(url, {
    headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0 (mailto:12312405@mail.sustech.edu.cn)" },
  });
  if (!resp.ok) throw new Error(`Europe PMC API error: ${resp.status}`);
  const data = await resp.json();
  const results = data.resultList?.result ?? [];
  return results.map((item: any) => ({
    title: item.title ?? "(No title)",
    url: item.doi ? `https://doi.org/${item.doi}` : (item.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${item.pmid}` : ""),
    snippet: item.abstractText || [item.authorString, item.journalTitle, item.pubYear].filter(Boolean).join(" "),
    score: 0.7,
    provider: "Europe PMC",
    doi: item.doi,
    pmid: item.pmid,
    pmcid: item.pmcid,
    authors: uniqueNonEmpty(String(item.authorString || "").split(/,\s*|\s+and\s+/i)),
    year: Number(item.pubYear) || undefined,
    venue: item.journalTitle || undefined,
    pdf_url: item.pmcid ? `https://www.ncbi.nlm.nih.gov/pmc/articles/${item.pmcid}/pdf/` : undefined,
  }));
}

async function dblpSearch(query: string, topK: number): Promise<SearchResult[]> {
  const url = `https://dblp.org/search/publ/api?q=${encodeURIComponent(query)}&format=json&h=${topK}`;
  const resp = await fetchWithRetry(url, { headers: { "User-Agent": "OpenClaw-EvidenceTracker/1.0" } });
  if (!resp.ok) throw new Error(`DBLP API error: ${resp.status}`);
  const data = await resp.json();
  const hits = data.result?.hits?.hit ?? [];
  return hits.map((hit: any) => ({
    title: hit.info?.title ?? "(No title)",
    url: hit.info?.url || (hit.info?.doi ? `https://doi.org/${hit.info.doi}` : ""),
    snippet: [hit.info?.authors?.author, hit.info?.venue, hit.info?.year].flat().filter(Boolean).join(" "),
    score: 0.65,
    provider: "DBLP",
    doi: hit.info?.doi,
    authors: uniqueNonEmpty(
      [hit.info?.authors?.author].flat().map((author: any) => typeof author === "string" ? author : author?.text),
    ),
    year: Number(hit.info?.year) || undefined,
    venue: hit.info?.venue || undefined,
  }));
}
// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?LLM Integration 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ?

// Store api reference for use in async functions
let pluginApi: any = null;

function resolveSecretInput(value: any, config: any): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";

  if (value.source === "env" && typeof value.id === "string") {
    return config.env?.vars?.[value.id]?.trim() || "";
  }

  return "";
}

async function callLLM(prompt: string, temperature = 0.3): Promise<string> {
  if (!pluginApi) {
    throw new Error("Plugin API not initialized");
  }

  try {
    // Direct HTTP call to OpenClaw's configured LLM API
    // Read the API configuration from openclaw.json
    const fs = await import("fs/promises");
    const path = await import("path");
    const os = await import("os");

    const configPath = path.join(os.homedir(), ".openclaw", "openclaw.json");
    const configContent = await fs.readFile(configPath, "utf-8");
    const config = JSON.parse(configContent);

    // Get the primary model configuration
    const primaryModel = config.agents?.defaults?.model?.primary || "deepseek/deepseek-chat";
    const [provider, model] = primaryModel.split("/");

    const providerConfig = config.models?.providers?.[provider];
    if (!providerConfig) {
      throw new Error(`Provider ${provider} not found in config`);
    }

    const baseUrl = providerConfig.baseUrl || "https://api.deepseek.com";
    const apiKey = resolveSecretInput(providerConfig.apiKey, config);
    if (!apiKey) {
      throw new Error(`API key for provider ${provider} could not be resolved`);
    }

    const requestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: "You are a research verification expert. Respond with ONLY the requested JSON format, no markdown, no code blocks, no additional text.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: temperature,
        stream: false,
      }),
    };

    let response: Response | null = null;
    let lastRequestError: any = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        response = await fetch(`${baseUrl}/chat/completions`, {
          ...requestInit,
          signal: AbortSignal.timeout(60000),
        });
        if (response.ok || (response.status < 500 && response.status !== 429)) break;
        lastRequestError = new Error(`LLM API returned retryable HTTP ${response.status}`);
      } catch (error: any) {
        lastRequestError = error;
      }
      if (attempt < 3) await sleep(1000 * attempt);
    }
    if (!response) {
      throw new Error(`LLM network request failed after 3 attempts: ${lastRequestError?.message || "unknown error"}`);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM API returned ${response.status}: ${errorText.slice(0, 200)}`);
    }

    // Always read as text first to handle both SSE and JSON
    const text = (await response.text()).replace(/^\uFEFF/, "");

    // Try to parse as SSE format first
    if (text.includes("data: ")) {
      const lines = text.split("\n");
      let fullContent = "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;

        const jsonStr = line.slice(6).trim(); // Remove "data: " prefix
        if (jsonStr === "[DONE]") break;
        if (jsonStr === "") continue;

        try {
          const chunk = JSON.parse(jsonStr);

          // Try different response formats
          const delta = chunk.choices?.[0]?.delta?.content ||
                       chunk.choices?.[0]?.message?.content ||
                       "";

          if (delta) {
            fullContent += delta;
          }
        } catch (e) {
          // Skip invalid JSON chunks
        }
      }

      if (fullContent) {
        return fullContent.trim();
      }

      // If no content found in SSE, log the response for debugging
      pluginApi.logger.error(`No content in SSE response. Full response: ${text.slice(0, 1000)}`);
      throw new Error(`Empty SSE response (no content generated)`);
    }

    // Try to parse as standard JSON
    try {
      const data = JSON.parse(text);
      const content = data.choices?.[0]?.message?.content;

      if (typeof content === 'string') {
        return content.trim();
      }

      throw new Error(`No content in JSON response: ${JSON.stringify(data).slice(0, 500)}`);
    } catch (parseErr: any) {
      pluginApi.logger.error(`Failed to parse response as JSON: ${parseErr.message}`);
      throw new Error(`Unexpected API response format: ${text.slice(0, 500)}`);
    }
  } catch (err: any) {
    pluginApi.logger.error(`LLM call failed: ${err.message}, stack: ${err.stack?.slice(0, 200)}`);
    throw new Error(`LLM_CALL_FAILED: ${err.message}`);
  }
}

async function verifyCitation(
  claim: string,
  citedSource: string,
  searchResults: SearchResult[],
  ideaTitle?: string,
  citationId = "external",
  hints: RetrievalHints = {},
): Promise<{
  verdict: VerificationVerdict | null;
  reason: string;
  support_level: number;
  actual_source_title?: string;
  actual_source_url?: string;
  verification_status?: VerificationStatus;
  evidence_excerpts?: EvidenceExcerpt[];
  fulltext_path?: string;
}> {

  // STEP 1: Validate citation exists
  const citationValidation = await validateCitationExists(citedSource);

  if (!citationValidation.exists) {
    return {
      verdict: "RED",
      reason: citationValidation.reason || "Citation does not exist or cannot be verified in academic databases",
      support_level: 0.0
    };
  }

  const paperTitle = citationValidation.metadata.title || citedSource;
  const paperUrl = citationValidation.sourceUrl || citationValidation.metadata.url || sourceUrlFromText(citedSource);
  try {
    const registryRecord = await registerResolvedCitation(citedSource, citationValidation.metadata);
    const candidates = await discoverExternalPdfCandidates(citedSource, citationValidation.metadata);
    const expectedIdentity: PaperIdentityInput = {
      title: paperTitle,
      doi: normalizeDoi(citationValidation.doi || citationValidation.metadata?.doi || extractDOI(citedSource)),
      arxiv_id: normalizeArxiv(
        citationValidation.metadata?.externalIds?.ArXiv
        || citationValidation.metadata?.external_ids?.ArXiv
        || citationValidation.metadata?.arxiv_id
        || extractArxivId(citedSource)
      ),
      pmid: citationValidation.metadata?.pmid,
      pmcid: citationValidation.metadata?.pmcid,
      year: Number(citationValidation.metadata?.year) || undefined,
    };
    const document = await downloadFirstValidPdf(candidates, citationId, registryRecord.canonical_id, expectedIdentity);
    const fullTextVerdict = await verifyAgainstFullText(claim, citedSource, document, ideaTitle, hints);
    return {
      verdict: fullTextVerdict.verdict,
      reason: `外部论文身份已通过多源检索确认，并从实际全文逐页核验。${fullTextVerdict.reason}`,
      support_level: fullTextVerdict.confidence,
      actual_source_title: paperTitle,
      actual_source_url: paperUrl,
      verification_status: "VERIFIED",
      evidence_excerpts: fullTextVerdict.excerpts,
      fulltext_path: document.file_path,
    };
  } catch (error: any) {
    const identityConflict = String(error.message || "").includes("IDENTITY_CONFLICT");
    return {
      verdict: identityConflict ? "RED" : null,
      reason: identityConflict
        ? `下载文件与目标论文身份冲突，已删除污染缓存：${error.message}`
        : `全文获取阻塞，不对 claim 内容作真实性裁决：${error.message}`,
      support_level: 0,
      actual_source_title: paperTitle,
      actual_source_url: paperUrl,
      verification_status: identityConflict ? "IDENTITY_CONFLICT" : "BLOCKED",
    };
  }

  // STEP 2: Get paper metadata
  let paperAbstract = citationValidation.metadata.abstract || "";
  const fallbackPaperTitle = citationValidation.metadata.title || "";
  const paperFields = citationValidation.metadata.fieldsOfStudy || [];
  const fallbackPaperUrl = citationValidation.sourceUrl || citationValidation.metadata.url || (citationValidation.doi
    ? `https://doi.org/${citationValidation.doi}`
    : undefined);

  // If no abstract, try to fetch from alternative sources
  if (!paperAbstract) {
    console.log(`  No abstract from primary source, trying alternatives...`);

    // Try Semantic Scholar if we have DOI or arXiv ID
    const doi = extractDOI(citedSource);
    const arxivId = extractArxivId(citedSource);

    if (doi) {
      try {
        console.log(`    闂?Semantic Scholar (DOI) for abstract...`);
        const response = await fetch(
          `https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=abstract`,
          { headers: { 'User-Agent': 'OpenClaw-Evidence-Tracker/1.0' }, signal: AbortSignal.timeout(10000) }
        );
        if (response.ok) {
          const data = await response.json();
          if (data.abstract) {
            console.log(`  闂?Found abstract via Semantic Scholar`);
            paperAbstract = data.abstract;
          }
        }
      } catch (err) {
        console.error(`    闂?Semantic Scholar abstract fetch failed:`, err);
      }
    }

    if (!paperAbstract && arxivId) {
      try {
        console.log(`    arXiv.org for abstract...`);
        const retryForArxiv = async (url: string, options: any, maxRetries = 1) => fetchWithRetry(url, options, maxRetries, 8000);
        const arxivMetadata = await fetchArxivMetadata(arxivId, retryForArxiv);
        if (arxivMetadata?.abstract) {
          paperAbstract = arxivMetadata.abstract;
          console.log(`  Found abstract via arXiv`);
        }
      } catch (err) {
        console.error(`    arXiv abstract fetch failed:`, err);
      }
    }
  }

  // If still no abstract after all attempts, return YELLOW
  if (!paperAbstract) {
    return {
      verdict: "YELLOW",
      reason: "Citation exists but abstract not available for verification - cannot confirm claim support",
      support_level: 0.5,
      actual_source_title: fallbackPaperTitle,
      actual_source_url: fallbackPaperUrl
    };
  }

  // STEP 3: Let LLM handle ALL semantic verification
  // No more keyword similarity filtering - LLM is better at understanding cross-disciplinary connections
  const llmVerdict = await verifyWithLLM(claim, citedSource, paperAbstract, fallbackPaperTitle, ideaTitle);

  return {
    verdict: llmVerdict.verdict,
    reason: llmVerdict.reason,
    support_level: llmVerdict.confidence,
    actual_source_title: fallbackPaperTitle,
    actual_source_url: fallbackPaperUrl
  };
}

// LLM-based verification with strict prompt
async function verifyWithLLM(
  claim: string,
  citedSource: string,
  paperAbstract: string,
  paperTitle: string,
  ideaTitle?: string
): Promise<{ verdict: "GREEN" | "YELLOW" | "RED"; reason: string; confidence: number }> {

  const contextNote = ideaTitle
    ? `\n**Research Context**: This citation is used in a cross-disciplinary research idea titled "${ideaTitle}". Consider whether the cited paper provides foundational concepts, methods, or evidence that logically support the claim, even if from a different field.`
    : "";

  const prompt = `You are a strict scientific evidence auditor. Evaluate whether the claim is supported by the resolved source. Prioritize correctness, real URLs, and traceability over creativity.

**Claim**: "${claim}"

**Cited Source**: "${citedSource}"

**Resolved Paper Title**: "${paperTitle}"

**Resolved Paper Abstract**:
${paperAbstract.slice(0, 1500)}
${contextNote}

Verdict boundaries:
- GREEN: the resolved source directly supports the exact claim. The citation title/identifier matches the resolved source, and the claim is not stronger than the evidence.
- YELLOW: the source is real and relevant, but support is indirect, partial, inferential, method-transfer/analogy based, or the claim is a mild overclaim that needs stronger evidence.
- RED: Unsupported Claim, severe Overclaim, Mis-citation, Contradiction, wrong source/title-ID mismatch, hallucinated identifier, missing source, or no evidence.

Error class definitions:
- Unsupported Claim: no input material or verified source supports the conclusion.
- Overclaim: the source supports a weaker claim but the report states a stronger/broader one.
- Mis-citation: the source is related but does not support this specific claim.
- Contradiction: the claim conflicts with the source.
- Wrong Source: DOI/arXiv/URL resolves to a different paper than cited.

Strict requirements:
1. Never mark GREEN because a paper is famous or generally related.
2. If title/identifier mismatch is visible, mark RED.
3. If support requires reading beyond the available abstract, mark YELLOW unless the abstract already proves it.
4. If the claim is a new proposed idea, prior work can be GREEN only for the prior-work fact, not for the untested new idea.
5. Mention the error class in the reason when verdict is YELLOW or RED.

Respond with ONLY a JSON object (no markdown, no code blocks):
{
  "verdict": "GREEN" | "YELLOW" | "RED",
  "reason": "Specific explanation including evidence found/missing and error class if applicable",
  "confidence": 0.0-1.0
}`;

  try {
    const response = await callLLM(prompt, 0.2);
    const match = response.match(/\{[\s\S]*\}/);
    if (match) {
      const result = JSON.parse(match[0]);
      return applyDeterministicEvidenceRules(claim, citedSource, paperAbstract, paperTitle, {
        verdict: result.verdict,
        reason: result.reason,
        confidence: result.confidence
      });
    }
  } catch (err: any) {
    console.error("LLM verification failed:", err);
    // If LLM call fails, return YELLOW with error message
    return {
      verdict: "YELLOW",
      reason: `LLM verification failed: ${err.message}. Manual review required.`,
      confidence: 0.3
    };
  }

  // Fallback: if response parsing fails, return YELLOW
  return {
    verdict: "YELLOW",
    reason: "LLM returned unexpected format. Manual review recommended.",
    confidence: 0.5
  };
}

// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?Report Generation 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々?


async function writeMarkdownAsPdf(markdown: string, outputPath: string): Promise<void> {
  const { writeFile, mkdtemp, rm } = await import("fs/promises");
  const { tmpdir } = await import("os");
  const { join } = await import("path");
  const { spawn } = await import("child_process");

  const tmp = await mkdtemp(join(tmpdir(), "openclaw-evidence-pdf-"));
  const htmlPath = join(tmp, "report.html");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:"Microsoft YaHei",Arial,sans-serif;max-width:920px;margin:32px auto;color:#111;line-height:1.55}h1,h2,h3{line-height:1.25}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #ddd;padding:6px;vertical-align:top}code{background:#f3f3f3;padding:1px 3px}pre{white-space:pre-wrap;background:#f7f7f7;padding:10px}a{color:#0645ad}
</style></head><body>${markdownToHtml(markdown)}</body></html>`;
  await writeFile(htmlPath, html, "utf-8");

  const candidates = [
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ];
  const { access } = await import("fs/promises");
  let browser = "";
  for (const candidate of candidates) {
    try { await access(candidate); browser = candidate; break; } catch {}
  }
  if (!browser) {
    await rm(tmp, { recursive: true, force: true });
    throw new Error("PDF export requires Microsoft Edge or Chrome on Windows, but no browser executable was found.");
  }

  await new Promise<void>((resolve, reject) => {
    const child = spawn(browser, ["--headless", "--disable-gpu", `--print-to-pdf=${outputPath}`, htmlPath], { windowsHide: true });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr += String(d); });
    child.on("error", reject);
    child.on("close", (code) => code === 0 ? resolve() : reject(new Error(`PDF export failed with code ${code}: ${stderr}`)));
  });
  await rm(tmp, { recursive: true, force: true });
}

function markdownToHtml(markdown: string): string {
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = markdown.split(/\r?\n/);
  let html = "";
  let inTable = false;
  for (const line of lines) {
    if (/^\|.*\|$/.test(line.trim())) {
      const cells = line.trim().slice(1, -1).split("|").map((c) => esc(c.trim()));
      if (cells.every((c) => /^:?-{3,}:?$/.test(c))) continue;
      if (!inTable) { html += "<table>"; inTable = true; }
      html += "<tr>" + cells.map((c) => `<td>${c}</td>`).join("") + "</tr>";
      continue;
    }
    if (inTable) { html += "</table>"; inTable = false; }
    if (/^###\s+/.test(line)) html += `<h3>${esc(line.replace(/^###\s+/, ""))}</h3>`;
    else if (/^##\s+/.test(line)) html += `<h2>${esc(line.replace(/^##\s+/, ""))}</h2>`;
    else if (/^#\s+/.test(line)) html += `<h1>${esc(line.replace(/^#\s+/, ""))}</h1>`;
    else if (/^-\s+/.test(line)) html += `<p>&bull; ${esc(line.replace(/^-\s+/, ""))}</p>`;
    else if (line.trim()) html += `<p>${esc(line)}</p>`;
    else html += "<br>";
  }
  if (inTable) html += "</table>";
  return html.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>');
}

function verdictBadge(verdict: "GREEN" | "YELLOW" | "RED"): string {
  const styles = {
    GREEN: "color:#15803d;font-weight:700;",
    YELLOW: "color:#a16207;font-weight:700;",
    RED: "color:#b91c1c;font-weight:700;",
  };
  return `<span style="${styles[verdict]}">&#9679; ${verdict}</span>`;
}

function colorizeVerdicts(markdown: string): string {
  const normalized = markdown
    .replace(/<span\b[^>]*>\s*(?:\u25cf|&#9679;)\s*(GREEN|YELLOW|RED)\s*<\/span>/gi, "$1")
    .replace(/(?:\u25cf|&#9679;)\s*(GREEN|YELLOW|RED)\b/g, "$1");
  return normalized.replace(/\b(GREEN|YELLOW|RED)\b/g, (match) => verdictBadge(match as VerificationVerdict));
}

function normalizeEvidenceText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function evidenceTokens(text: string): string[] {
  const ascii = text.toLowerCase().match(/[a-z0-9][a-z0-9_-]{2,}/g) || [];
  const cjk = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  return [...new Set([...ascii, ...cjk])].filter((token) => token.length >= 2);
}

async function parsePdfDocument(filePath: string): Promise<ParsedDocument> {
  const { readFile } = await import("fs/promises");
  const { createHash } = await import("crypto");
  const buffer = await readFile(filePath);
  if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error(`SOURCE_PDF_INVALID: ${filePath} is not a PDF file`);
  }

  const module: any = await import("pdf-parse");
  const pdfParse = module.default || module;
  const pages: DocumentPage[] = [];
  let pageNumber = 0;
  const result = await pdfParse(buffer, {
    pagerender: async (pageData: any) => {
      pageNumber += 1;
      const content = await pageData.getTextContent({
        normalizeWhitespace: true,
        disableCombineTextItems: false,
      });
      const text = normalizeEvidenceText(
        (content.items || []).map((item: any) => item.str || "").join(" ")
      );
      pages.push({ page_number: pageNumber, text });
      return text;
    },
  });

  if (!pages.length && result?.text) {
    pages.push({ page_number: 1, text: normalizeEvidenceText(result.text) });
  }
  const usefulChars = pages.reduce((sum, page) => sum + page.text.length, 0);
  if (usefulChars < 200) {
    throw new Error(`SOURCE_PDF_TEXT_UNAVAILABLE: extracted only ${usefulChars} characters; OCR may be required`);
  }
  return {
    file_path: filePath,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    page_count: Number(result?.numpages || pages.length),
    pages,
  };
}

function extractDocumentDois(text: string): string[] {
  return uniqueNonEmpty(
    [...text.matchAll(/10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi)]
      .map((match) => normalizeDoi(match[0])),
  );
}

function extractDocumentArxivIds(text: string): string[] {
  return uniqueNonEmpty(
    [...text.matchAll(/(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?/gi)]
      .map((match) => normalizeArxiv(match[1])),
  );
}

function expectedTitleCoverage(expectedTitle: string, documentText: string): number {
  const expectedTokens = [...new Set(retrievalTokens(expectedTitle).filter((token) => token.length >= 3))];
  if (!expectedTokens.length) return 1;
  const documentTokens = new Set(retrievalTokens(documentText));
  return expectedTokens.filter((token) => documentTokens.has(token)).length / expectedTokens.length;
}

function validateDownloadedDocumentIdentity(
  document: ParsedDocument,
  expected: PaperIdentityInput,
): { valid: boolean; reason: string } {
  const frontMatter = document.pages.slice(0, 2).map((page) => page.text).join("\n");
  const expectedDoi = normalizeDoi(expected.doi);
  const expectedArxiv = normalizeArxiv(expected.arxiv_id || expected.doi);
  const foundDois = extractDocumentDois(frontMatter);
  const foundArxivIds = extractDocumentArxivIds(frontMatter);

  if (expectedDoi && foundDois.length > 0 && !foundDois.includes(expectedDoi)) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected DOI ${expectedDoi}, PDF front matter contains ${foundDois.join(", ")}`,
    };
  }
  if (expectedArxiv && foundArxivIds.length > 0 && !foundArxivIds.includes(expectedArxiv)) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected arXiv ${expectedArxiv}, PDF front matter contains ${foundArxivIds.join(", ")}`,
    };
  }

  const expectedTitle = String(expected.title || "").trim();
  const titleCoverage = expectedTitle ? expectedTitleCoverage(expectedTitle, frontMatter) : 1;
  const identifierMatched = Boolean(
    (expectedDoi && foundDois.includes(expectedDoi))
    || (expectedArxiv && foundArxivIds.includes(expectedArxiv))
  );
  if (expectedTitle && titleCoverage < 0.58 && !identifierMatched) {
    return {
      valid: false,
      reason: `IDENTITY_CONFLICT: expected title "${expectedTitle}" has only ${(titleCoverage * 100).toFixed(0)}% token coverage in the PDF front matter`,
    };
  }
  return {
    valid: true,
    reason: `Identity verified by ${identifierMatched ? "identifier and title" : "front-matter title"} (${(titleCoverage * 100).toFixed(0)}% title coverage)`,
  };
}

interface RetrievalHints {
  page_hint?: number[];
  section_hint?: string;
}

interface DocumentChunk {
  chunk_id: string;
  page_number: number;
  text: string;
  tokens: string[];
}

function retrievalTokens(text: string): string[] {
  const normalized = normalizeEvidenceText(text).toLowerCase();
  const words = normalized.match(/[a-z0-9][a-z0-9_.-]{1,}/g) || [];
  const cjkRuns = normalized.match(/[\u4e00-\u9fff]{2,}/g) || [];
  const cjkNgrams = cjkRuns.flatMap((run) => {
    const grams: string[] = [];
    for (let size = 2; size <= 3; size += 1) {
      for (let index = 0; index <= run.length - size; index += 1) {
        grams.push(run.slice(index, index + size));
      }
    }
    return grams;
  });
  return [...words, ...cjkNgrams];
}

function buildDocumentChunks(document: ParsedDocument): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  const targetLength = 1400;
  const overlap = 280;
  for (const page of document.pages) {
    const text = normalizeEvidenceText(page.text);
    if (!text) continue;
    if (text.length <= targetLength) {
      chunks.push({
        chunk_id: `${page.page_number}:0`,
        page_number: page.page_number,
        text,
        tokens: retrievalTokens(text),
      });
      continue;
    }
    let start = 0;
    let chunkIndex = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + targetLength);
      if (end < text.length) {
        const boundary = Math.max(
          text.lastIndexOf(". ", end),
          text.lastIndexOf("。", end),
          text.lastIndexOf("; ", end),
          text.lastIndexOf("；", end),
        );
        if (boundary > start + 700) end = boundary + 1;
      }
      const chunkText = text.slice(start, end).trim();
      if (chunkText) {
        chunks.push({
          chunk_id: `${page.page_number}:${chunkIndex}`,
          page_number: page.page_number,
          text: chunkText,
          tokens: retrievalTokens(chunkText),
        });
      }
      if (end >= text.length) break;
      start = Math.max(start + 1, end - overlap);
      chunkIndex += 1;
    }
  }
  return chunks;
}

function bm25Scores(chunks: DocumentChunk[], queryTokens: string[]): Map<string, number> {
  const scores = new Map<string, number>();
  if (!chunks.length || !queryTokens.length) return scores;
  const uniqueQuery = [...new Set(queryTokens)];
  const averageLength = chunks.reduce((sum, chunk) => sum + chunk.tokens.length, 0) / chunks.length || 1;
  const documentFrequency = new Map<string, number>();
  for (const token of uniqueQuery) {
    documentFrequency.set(token, chunks.filter((chunk) => chunk.tokens.includes(token)).length);
  }
  const k1 = 1.5;
  const b = 0.75;
  for (const chunk of chunks) {
    const frequencies = new Map<string, number>();
    for (const token of chunk.tokens) frequencies.set(token, (frequencies.get(token) || 0) + 1);
    let score = 0;
    for (const token of uniqueQuery) {
      const tf = frequencies.get(token) || 0;
      if (!tf) continue;
      const df = documentFrequency.get(token) || 0;
      const idf = Math.log(1 + (chunks.length - df + 0.5) / (df + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * chunk.tokens.length / averageLength)));
    }
    if (score > 0) scores.set(chunk.chunk_id, score);
  }
  return scores;
}

function hashedVector(tokens: string[], dimensions = 384): Float64Array {
  const vector = new Float64Array(dimensions);
  for (const token of tokens) {
    const hash = Number.parseInt(stableTextHash(token), 16) >>> 0;
    const index = hash % dimensions;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vector[index] += sign * (1 + Math.min(token.length, 12) / 12);
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
  for (let index = 0; index < vector.length; index += 1) vector[index] /= norm;
  return vector;
}

function cosineSimilarity(left: Float64Array, right: Float64Array): number {
  let score = 0;
  for (let index = 0; index < left.length; index += 1) score += left[index] * right[index];
  return score;
}

async function expandClaimForRetrieval(claim: string, sectionHint?: string): Promise<string[]> {
  try {
    const response = await callLLM(`Expand this scientific claim into retrieval concepts for full-text search.
Return JSON only: {"terms":["short term", "..."]}.
Include synonyms, abbreviations, method names, variables, and likely wording in the source paper.
Do not add claims or facts.

Claim: ${claim}
Section hint: ${sectionHint || "N/A"}`, 0);
    const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed.terms)
      ? parsed.terms.map((term: any) => String(term).trim()).filter(Boolean).slice(0, 24)
      : [];
  } catch {
    return [];
  }
}

async function findEvidenceExcerpts(
  document: ParsedDocument,
  claim: string,
  hints: RetrievalHints = {},
  limit = 12,
): Promise<EvidenceExcerpt[]> {
  const chunks = buildDocumentChunks(document);
  if (!chunks.length) return [];
  const expandedTerms = await expandClaimForRetrieval(claim, hints.section_hint);
  const queryText = [claim, hints.section_hint, ...expandedTerms].filter(Boolean).join(" ");
  const queryTokens = retrievalTokens(queryText);
  const claimTokens = retrievalTokens(claim);
  const numericTokens = [...new Set(
    [...claim.matchAll(/(?<![\p{L}\d])\d+(?:\.\d+)?%?/gu)].map((match) => match[0].toLowerCase())
  )];
  const bm25 = bm25Scores(chunks, queryTokens);
  const queryVector = hashedVector(queryTokens);
  const vectorScores = new Map<string, number>(
    chunks.map((chunk) => [chunk.chunk_id, cosineSimilarity(queryVector, hashedVector(chunk.tokens))]),
  );
  const pageHints = new Set((hints.page_hint || []).filter((page) => Number.isFinite(page) && page > 0));
  const sectionTerms = retrievalTokens(hints.section_hint || "");
  const rankedLists: Array<{ name: string; ids: string[] }> = [
    {
      name: "bm25",
      ids: [...bm25.entries()].sort((left, right) => right[1] - left[1]).slice(0, 14).map(([id]) => id),
    },
    {
      name: "vector",
      ids: [...vectorScores.entries()].sort((left, right) => right[1] - left[1]).slice(0, 14).map(([id]) => id),
    },
    {
      name: "hint",
      ids: chunks
        .filter((chunk) =>
          pageHints.has(chunk.page_number)
          || (sectionTerms.length > 0 && sectionTerms.some((term) => chunk.tokens.includes(term)))
        )
        .slice(0, 14)
        .map((chunk) => chunk.chunk_id),
    },
    {
      name: "numeric",
      ids: numericTokens.length
        ? chunks.filter((chunk) => numericTokens.some((number) => chunk.text.toLowerCase().includes(number))).slice(0, 14).map((chunk) => chunk.chunk_id)
        : [],
    },
  ];
  const fused = new Map<string, { score: number; sources: string[] }>();
  for (const list of rankedLists) {
    list.ids.forEach((id, rank) => {
      const current = fused.get(id) || { score: 0, sources: [] };
      current.score += 1 / (60 + rank + 1);
      current.sources.push(list.name);
      fused.set(id, current);
    });
  }
  return [...fused.entries()]
    .sort((left, right) => right[1].score - left[1].score)
    .slice(0, limit)
    .map(([id, fusedScore]) => {
      const chunk = chunks.find((item) => item.chunk_id === id)!;
      const matchedClaimTokens = [...new Set(claimTokens)].filter((token) => chunk.tokens.includes(token));
      const lexicalScore = claimTokens.length ? matchedClaimTokens.length / new Set(claimTokens).size : 0;
      const hintScore = pageHints.has(chunk.page_number)
        || (sectionTerms.length > 0 && sectionTerms.some((term) => chunk.tokens.includes(term)))
        ? 1
        : 0;
      return {
        page_number: chunk.page_number,
        text: chunk.text,
        lexical_score: lexicalScore,
        bm25_score: bm25.get(id) || 0,
        vector_score: vectorScores.get(id) || 0,
        hint_score: hintScore,
        retrieval_sources: fusedScore.sources,
      };
    });
}

async function verifyAgainstFullText(
  claim: string,
  citedSource: string,
  document: ParsedDocument,
  ideaTitle?: string,
  hints: RetrievalHints = {},
): Promise<{ verdict: VerificationVerdict; reason: string; confidence: number; excerpts: EvidenceExcerpt[] }> {
  const excerpts = await findEvidenceExcerpts(document, claim, hints, 12);
  if (!excerpts.length) {
    return {
      verdict: "RED",
      reason: "Unsupported Claim: the claim's key terms could not be located anywhere in the parsed full text.",
      confidence: 0.92,
      excerpts: [],
    };
  }

  const evidenceBlock = excerpts
    .map((excerpt, index) => `[${index + 1}] Page ${excerpt.page_number}; BM25 ${Number(excerpt.bm25_score || 0).toFixed(2)}; vector ${(Number(excerpt.vector_score || 0) * 100).toFixed(0)}%; hint ${excerpt.hint_score ? "yes" : "no"}; routes ${(excerpt.retrieval_sources || []).join("+")}:\n${excerpt.text}`)
    .join("\n\n");
  const response = await callLLM(`You are a strict scientific full-text entailment auditor.

Claim: ${claim}
Cited source: ${citedSource}
Research idea context: ${ideaTitle || "N/A"}

The following excerpts were retrieved from the actual PDF using BM25, vector recall, numeric matching, and page/section hints. Judge only from them:
${evidenceBlock}

ENTAILMENT = the exact atomic claim is directly stated or demonstrated.
PARTIAL = the excerpts support only a weaker part, analogy, method transfer, or reasonable inference.
CONTRADICTION = the source conflicts with the claim.
NOT_FOUND = the retrieved full-text evidence does not support the claim.

Return JSON only:
{"relation":"ENTAILMENT|PARTIAL|CONTRADICTION|NOT_FOUND","reason":"specific Chinese explanation citing page numbers","confidence":0.0}`, 0.1);
  const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
  if (!match) throw new Error("FULLTEXT_AUDIT_INVALID_JSON");
  const parsed = JSON.parse(match[0]);
  const relation = String(parsed.relation || "").toUpperCase();
  const mappedVerdict: VerificationVerdict = relation === "ENTAILMENT"
    ? "GREEN"
    : relation === "PARTIAL"
      ? "YELLOW"
      : "RED";
  const result = applyDeterministicEvidenceRules(claim, citedSource, evidenceBlock, citedSource, {
    verdict: mappedVerdict,
    reason: parsed.reason,
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence))),
  });
  return { ...result, excerpts };
}

async function discoverExternalPdfCandidates(citedSource: string, metadata: any): Promise<string[]> {
  const candidates = new Set<string>();
  const addCandidate = (rawUrl?: string | null) => {
    if (!rawUrl) return;
    const url = String(rawUrl).trim().replace(/[,.]+$/, "");
    if (!/^https?:\/\//i.test(url)) return;
    candidates.add(url);

    // Derive stable PDF endpoints from common open academic landing pages.
    const openReviewId = url.match(/openreview\.net\/(?:forum|attachment)\?id=([^&#]+)/i)?.[1];
    if (openReviewId) candidates.add(`https://openreview.net/pdf?id=${openReviewId}`);

    const acl = url.match(/^(https?:\/\/aclanthology\.org\/[^?#/]+)\/?(?:[?#].*)?$/i)?.[1];
    if (acl) candidates.add(`${acl}.pdf`);

    const pmlr = url.match(/^(https?:\/\/proceedings\.mlr\.press\/v\d+\/[^?#.]+)\.html/i)?.[1];
    if (pmlr) candidates.add(`${pmlr}.pdf`);

    if (/openaccess\.thecvf\.com\/content\//i.test(url) && /\/html\/.+\.html/i.test(url)) {
      candidates.add(url.replace(/\/html\//i, "/papers/").replace(/\.html(?:[?#].*)?$/i, "_paper.pdf"));
    }

    if (/papers\.nips\.cc\/paper_files\/paper\//i.test(url) && /-Abstract-(?:Conference|Datasets_and_Benchmarks)\.html/i.test(url)) {
      candidates.add(url.replace(/-Abstract-(Conference|Datasets_and_Benchmarks)\.html/i, "-Paper-$1.pdf"));
    }
  };

  const direct = [
    ...(citedSource.match(/https?:\/\/[^\s)]+/gi) || []),
    metadata?.url,
  ];
  for (const url of direct) addCandidate(url);

  const arxivId = extractArxivId(citedSource)
    || metadata?.externalIds?.ArXiv
    || metadata?.external_ids?.ArXiv
    || metadata?.arxiv_id;
  if (arxivId) {
    addCandidate(`https://arxiv.org/pdf/${arxivId}.pdf`);
    addCandidate(`https://export.arxiv.org/pdf/${arxivId}.pdf`);
  }
  for (const url of [
    metadata?.openAccessPdf?.url,
    metadata?.best_oa_location?.pdf_url,
    metadata?.primary_location?.pdf_url,
    ...(metadata?.locations || []).map((location: any) => location?.pdf_url),
  ]) {
    addCandidate(url);
  }

  const title = String(metadata?.title || "").trim();
  if (title) {
    const headers = { "User-Agent": "OpenClaw-Evidence-Tracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" };
    const titleRequests = [
      fetch(`https://api.openalex.org/works?search=${encodeURIComponent(title)}&per-page=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(title)}&limit=5&fields=title,externalIds,openAccessPdf`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.crossref.org/works?query.title=${encodeURIComponent(title)}&rows=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE:%22${encodeURIComponent(title)}%22&format=json&pageSize=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.archives-ouvertes.fr/search/?q=title_t:%22${encodeURIComponent(title)}%22&fl=title_s,fileMain_s,uri_s,doiId_s&rows=5&wt=json`, { headers, signal: AbortSignal.timeout(15000) }),
    ];
    const titleResults = await Promise.allSettled(titleRequests);
    for (const item of titleResults) {
      if (item.status !== "fulfilled" || !item.value.ok) continue;
      const data: any = await item.value.json().catch(() => null);
      const records = data?.results
        || data?.data
        || data?.message?.items
        || data?.resultList?.result
        || data?.response?.docs
        || [];
      for (const record of records) {
        const candidateTitle = String(
          Array.isArray(record?.title) ? record.title[0] : record?.title || record?.display_name || record?.title_s?.[0] || ""
        ).trim();
        if (!candidateTitle || titleSimilarity(title, candidateTitle) < 0.82) continue;
        const discoveredArxiv = record?.externalIds?.ArXiv || record?.external_ids?.ArXiv;
        if (discoveredArxiv) {
          addCandidate(`https://arxiv.org/pdf/${discoveredArxiv}.pdf`);
          addCandidate(`https://export.arxiv.org/pdf/${discoveredArxiv}.pdf`);
        }
        for (const url of [
          record?.openAccessPdf?.url,
          record?.best_oa_location?.pdf_url,
          record?.primary_location?.pdf_url,
          ...(record?.locations || []).map((location: any) => location?.pdf_url),
          ...(record?.link || [])
            .filter((link: any) => /pdf/i.test(link?.["content-type"] || ""))
            .map((link: any) => link?.URL),
          record?.fileMain_s,
          record?.uri_s,
        ]) addCandidate(url);

        const pmcid = String(record?.pmcid || "").replace(/^PMC/i, "");
        if (pmcid) {
          addCandidate(`https://pmc.ncbi.nlm.nih.gov/articles/PMC${pmcid}/pdf/`);
          addCandidate(`https://europepmc.org/articles/PMC${pmcid}?pdf=render`);
        }
      }
    }
  }

  const doi = extractDOI(citedSource);
  if (doi) {
    const headers = { "User-Agent": "OpenClaw-Evidence-Tracker/2.0 (mailto:12312405@mail.sustech.edu.cn)" };
    const requests = [
      fetch(`https://api.openalex.org/works/https://doi.org/${doi}`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.semanticscholar.org/graph/v1/paper/DOI:${doi}?fields=externalIds,openAccessPdf,url`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.unpaywall.org/v2/${doi}?email=12312405@mail.sustech.edu.cn`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.crossref.org/works/${doi}`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:${encodeURIComponent(doi)}&format=json&pageSize=5`, { headers, signal: AbortSignal.timeout(15000) }),
      fetch(`https://api.datacite.org/dois/${encodeURIComponent(doi)}`, { headers, signal: AbortSignal.timeout(15000) }),
    ];
    const settled = await Promise.allSettled(requests);
    for (const item of settled) {
      if (item.status !== "fulfilled" || !item.value.ok) continue;
      const data: any = await item.value.json().catch(() => null);
      const discoveredArxiv = normalizeArxiv(
        data?.externalIds?.ArXiv
        || data?.external_ids?.ArXiv
        || data?.ids?.arxiv
        || data?.best_oa_location?.landing_page_url,
      );
      if (discoveredArxiv) {
        addCandidate(`https://arxiv.org/pdf/${discoveredArxiv}.pdf`);
        addCandidate(`https://export.arxiv.org/pdf/${discoveredArxiv}.pdf`);
      }
      for (const url of [
        data?.openAccessPdf?.url,
        data?.url,
        data?.best_oa_location?.url_for_pdf,
        data?.best_oa_location?.pdf_url,
        data?.primary_location?.pdf_url,
        ...(data?.locations || []).map((location: any) => location?.pdf_url),
        ...(data?.oa_locations || []).map((location: any) => location?.url_for_pdf),
        ...(data?.message?.link || [])
          .filter((link: any) => /pdf/i.test(link?.["content-type"] || ""))
          .map((link: any) => link?.URL),
        data?.message?.resource?.primary?.URL,
        data?.message?.URL,
        data?.data?.attributes?.url,
        ...(Array.isArray(data?.data?.attributes?.contentUrl)
          ? data.data.attributes.contentUrl
          : [data?.data?.attributes?.contentUrl]),
      ]) addCandidate(url);

      for (const result of data?.resultList?.result || []) {
        const pmcid = String(result.pmcid || "").replace(/^PMC/i, "");
        if (pmcid) {
          addCandidate(`https://pmc.ncbi.nlm.nih.gov/articles/PMC${pmcid}/pdf/`);
          addCandidate(`https://europepmc.org/articles/PMC${pmcid}?pdf=render`);
        }
      }
    }

    if (/^10\.1101\//i.test(doi)) {
      addCandidate(`https://www.biorxiv.org/content/${doi}.full.pdf`);
      addCandidate(`https://www.medrxiv.org/content/${doi}.full.pdf`);
    }

    // DOI content negotiation sometimes resolves directly to a PDF.
    addCandidate(`https://doi.org/${doi}`);
  }
  return [...candidates];
}

async function downloadFirstValidPdf(
  candidates: string[],
  citationId: string,
  canonicalId?: string,
  expectedIdentity: PaperIdentityInput = {},
): Promise<ParsedDocument> {
  const { access, mkdir, unlink, writeFile } = await import("fs/promises");
  const { join } = await import("path");
  const cacheDir = "C:\\Users\\David\\.openclaw\\workspace\\evidence-cache";
  await mkdir(cacheDir, { recursive: true });
  const registry = await loadLiteratureRegistry();
  const registryRecord = canonicalId
    ? registry.find(record => record.canonical_id === canonicalId)
    : undefined;
  const errors: string[] = [];
  const identityConflicts: string[] = [];

  if (registryRecord?.fulltext_path) {
    try {
      await access(registryRecord.fulltext_path);
      const cachedDocument = await parsePdfDocument(registryRecord.fulltext_path);
      const identity = validateDownloadedDocumentIdentity(cachedDocument, expectedIdentity);
      if (identity.valid) return cachedDocument;
      identityConflicts.push(identity.reason);
      registryRecord.identity_conflicts = [
        ...(registryRecord.identity_conflicts || []),
        {
          detected_at: new Date().toISOString(),
          reason: identity.reason,
          fulltext_path: registryRecord.fulltext_path,
        },
      ].slice(-40);
      await unlink(registryRecord.fulltext_path).catch(() => undefined);
      registryRecord.fulltext_path = undefined;
      registryRecord.fulltext_sha256 = undefined;
      registryRecord.download_attempts = registryRecord.download_attempts.map((attempt) =>
        attempt.status === "SUCCESS"
          ? { ...attempt, status: "FAILED" as const, error: identity.reason, fulltext_path: undefined }
          : attempt
      );
      await saveLiteratureRegistry(registry);
    } catch {
      registryRecord.fulltext_path = undefined;
      registryRecord.fulltext_sha256 = undefined;
    }
  }

  const successfulUrls = new Set(
    (registryRecord?.download_attempts || [])
      .filter(attempt => attempt.status === "SUCCESS")
      .map(attempt => attempt.url),
  );
  const failedUrls = new Set(
    (registryRecord?.download_attempts || [])
      .filter(attempt => attempt.status === "FAILED")
      .map(attempt => attempt.url),
  );
  const orderedCandidates = uniqueNonEmpty([
    ...successfulUrls,
    ...(registryRecord?.pdf_urls || []),
    ...candidates.filter(url => !failedUrls.has(url)),
    ...candidates.filter(url => failedUrls.has(url)),
  ]);
  const tryCandidate = async (url: string): Promise<{ url: string; bytes: Buffer } | null> => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(url, {
          redirect: "follow",
          headers: {
            "User-Agent": "Mozilla/5.0 OpenClaw-Evidence-Tracker/2.0",
            "Accept": "application/pdf, application/octet-stream;q=0.9, */*;q=0.1",
          },
          signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("response is not PDF");
        return { url, bytes };
      } catch (error: any) {
        errors.push(`${url} attempt ${attempt}: ${error.message}`);
        if (registryRecord) {
          registryRecord.download_attempts = [
            ...registryRecord.download_attempts.filter(item => item.url !== url),
            { url, status: "FAILED", attempted_at: new Date().toISOString(), error: error.message },
          ].slice(-80);
          registryRecord.updated_at = new Date().toISOString();
        }
      }
    }
    return null;
  };

  // Probe independent hosts in small parallel batches. This keeps retries
  // thorough without forcing the user to wait for every dead host serially.
  for (let index = 0; index < orderedCandidates.length; index += 4) {
    const batch = orderedCandidates.slice(index, index + 4);
    const results = await Promise.all(batch.map(tryCandidate));
    for (const successful of results.filter((result): result is { url: string; bytes: Buffer } => result !== null)) {
      const fileKey = canonicalId ? `paper-${stableTextHash(canonicalId)}` : citationId;
      const path = join(cacheDir, `${fileKey}.pdf`);
      await writeFile(path, successful.bytes);
      const document = await parsePdfDocument(path);
      const identity = validateDownloadedDocumentIdentity(document, expectedIdentity);
      if (!identity.valid) {
        identityConflicts.push(`${successful.url}: ${identity.reason}`);
        await unlink(path).catch(() => undefined);
        if (registryRecord) {
          registryRecord.identity_conflicts = [
            ...(registryRecord.identity_conflicts || []),
            {
              detected_at: new Date().toISOString(),
              reason: identity.reason,
              url: successful.url,
            },
          ].slice(-40);
          registryRecord.download_attempts = [
            ...registryRecord.download_attempts.filter(item => item.url !== successful.url),
            { url: successful.url, status: "FAILED", attempted_at: new Date().toISOString(), error: identity.reason },
          ].slice(-80);
          registryRecord.updated_at = new Date().toISOString();
          await saveLiteratureRegistry(registry);
        }
        continue;
      }
      if (registryRecord) {
        registryRecord.pdf_urls = uniqueNonEmpty([...registryRecord.pdf_urls, successful.url]);
        registryRecord.download_attempts = [
          ...registryRecord.download_attempts.filter(item => item.url !== successful.url),
          { url: successful.url, status: "SUCCESS", attempted_at: new Date().toISOString(), fulltext_path: path },
        ].slice(-80);
        registryRecord.fulltext_path = path;
        registryRecord.fulltext_sha256 = document.sha256;
        registryRecord.updated_at = new Date().toISOString();
        await saveLiteratureRegistry(registry);
      }
      return document;
    }
  }
  if (registryRecord) await saveLiteratureRegistry(registry);
  if (identityConflicts.length > 0) {
    throw new Error(`IDENTITY_CONFLICT after rejecting mismatched PDF files: ${identityConflicts.slice(-6).join("; ")}`);
  }
  throw new Error(
    `FULLTEXT_DOWNLOAD_BLOCKED after discovery via direct/official URLs, arXiv, OpenAlex, Semantic Scholar, Unpaywall, CrossRef, Europe PMC/PMC, DataCite, HAL, and supported conference repositories: ${errors.slice(-12).join("; ") || "no usable PDF candidates discovered"}`
  );
}

async function clearEvidenceFulltextCache(): Promise<{ deleted_files: number; cleared_records: number }> {
  const { readdir, unlink } = await import("fs/promises");
  const { join, resolve } = await import("path");
  const cacheDir = resolve("C:\\Users\\David\\.openclaw\\workspace\\evidence-cache");
  let deletedFiles = 0;
  try {
    for (const entry of await readdir(cacheDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const target = resolve(join(cacheDir, entry.name));
      if (!target.startsWith(`${cacheDir}\\`)) continue;
      await unlink(target).catch(() => undefined);
      deletedFiles += 1;
    }
  } catch {
    // An absent cache directory is already clean.
  }

  const registry = await loadLiteratureRegistry();
  let clearedRecords = 0;
  for (const record of registry) {
    if (!record.fulltext_path) continue;
    const fulltextPath = resolve(record.fulltext_path);
    if (fulltextPath === cacheDir || fulltextPath.startsWith(`${cacheDir}\\`)) {
      record.fulltext_path = undefined;
      record.fulltext_sha256 = undefined;
      record.updated_at = new Date().toISOString();
      record.download_attempts = record.download_attempts.map((attempt) => ({
        ...attempt,
        fulltext_path: undefined,
      }));
      clearedRecords += 1;
    }
  }
  if (clearedRecords > 0) await saveLiteratureRegistry(registry);
  return { deleted_files: deletedFiles, cleared_records: clearedRecords };
}

function prepareIdeasMarkdown(ideasMarkdown: string, fallbackTitle: string): { title: string; body: string } {
  let body = ideasMarkdown.trim();
  let title = fallbackTitle.trim() || "证据链追踪报告";

  const h1 = body.match(/^#\s+(.+?)\s*$/m);
  if (h1) {
    title = h1[1].trim();
    body = body.replace(h1[0], "").trim();
  }

  body = body
    .replace(
      /(?:^|\n)###\s*中英文标题\s*\n\*\*.+?\*\*\s*\/\s*\*.+?\*\s*(?=\n|$)/g,
      "\n"
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, body: colorizeVerdicts(body) };
}

function evidenceSourceType(cit: Pick<Citation, "source_type">): "PDF" | "External" {
  return cit.source_type === "uploaded_pdf" ? "PDF" : "External";
}

function blockedBadge(): string {
  return '<span style="color:#6b7280;font-weight:700;">&#9679; BLOCKED</span>';
}

function evidenceStatusBadge(citation: VerifiedCitation): string {
  return citation.verification_status === "BLOCKED"
    ? blockedBadge()
    : verdictBadge(citation.verdict || "RED");
}

function synchronizeIdeaVerdicts(markdown: string, citations: VerifiedCitation[]): string {
  const statusByCitation = new Map<string, VerificationVerdict | "BLOCKED">(citations.map((citation) => [
    citation.citation_id,
    citation.verification_status === "BLOCKED" ? "BLOCKED" : (citation.verdict || "RED"),
  ]));
  return markdown
    .split("\n")
    .map((line) => {
      const citationId = line.match(/\bCIT-\d{3}\b/)?.[0];
      const status = citationId ? statusByCitation.get(citationId) : undefined;
      if (!status) return line;
      const badge = status === "BLOCKED" ? blockedBadge() : verdictBadge(status);
      return line
        .replace(/<span\b[^>]*>\s*(?:\u25cf|&#9679;)\s*(?:GREEN|YELLOW|RED|BLOCKED)\s*<\/span>/gi, badge)
        .replace(/\b(?:GREEN|YELLOW|RED|BLOCKED)\b/g, status);
    })
    .join("\n");
}

function buildEvidenceReport(session: EvidenceSession, ideasMarkdown = ""): string {
  const preparedIdeas = prepareIdeasMarkdown(ideasMarkdown, session.idea_title || session.source_paper);
  preparedIdeas.body = synchronizeIdeaVerdicts(preparedIdeas.body, session.verified_citations);
  const completed = session.verified_citations.filter((c) => c.verification_status !== "BLOCKED");
  const stats = {
    total: session.verified_citations.length,
    green: completed.filter((c) => c.verdict === "GREEN").length,
    yellow: completed.filter((c) => c.verdict === "YELLOW").length,
    red: completed.filter((c) => c.verdict === "RED").length,
    blocked: session.verified_citations.filter((c) => c.verification_status === "BLOCKED").length,
    external: session.verified_citations.filter((c) => evidenceSourceType(c) === "External").length,
    pdf: session.verified_citations.filter((c) => evidenceSourceType(c) === "PDF").length,
  };

  let md = `# ${preparedIdeas.title}\n\n`;
  md += `- **会话 ID**：${session.session_id}\n`;
  md += `- **源论文**：${session.source_paper}\n`;
  md += `- **生成主题**：${session.idea_title}\n`;
  md += `- **开始时间**：${session.started_at}\n\n`;

  md += `## 第一部分：新的 idea 及其证据\n\n`;
  if (preparedIdeas.body) {
    md += `${preparedIdeas.body}\n\n`;
  } else {
    md += `> 本次工具调用未传入第一部分正文。请在调用 generate_evidence_report 时通过 ideas_markdown 参数传入 3 个 idea 的中文说明、关键 claim 与证据表。\n\n`;
  }

  md += `## 第二部分：证据链追踪报告\n\n`;

  md += `### 统计摘要\n\n`;
  md += `- **证据总数**：${stats.total}\n`;
  md += `- ${verdictBadge("GREEN")}（直接支持）：${stats.green}\n`;
  md += `- ${verdictBadge("YELLOW")}（部分支持 / 合理推断）：${stats.yellow}\n`;
  md += `- ${verdictBadge("RED")}（不支持 / 错源 / 矛盾）：${stats.red}\n`;
  md += `- ${blockedBadge()}（多源全文获取或解析仍受阻，未作科学裁决）：${stats.blocked}\n`;
  md += `- **PDF 内证据**：${stats.pdf}\n`;
  md += `- **外部英文文献证据**：${stats.external}\n\n`;

  md += `### 判定边界\n\n`;
  md += `- ${verdictBadge("GREEN")}：来源直接支持该具体 claim，且 claim 强度不超过证据；外部论文真实存在本身不等于 claim 为 GREEN。\n`;
  md += `- ${verdictBadge("YELLOW")}：来源真实且相关，但属于合理推断、方法迁移、类比支持、未测试的新 idea、性能预期、机制猜想，或当前只能验证摘要/元数据。\n`;
  md += `- ${verdictBadge("RED")}：多源检索后仍找不到来源、错源、虚构 DOI/arXiv/URL、严重 overclaim、mis-citation、contradiction，或来源无法支持该 claim。\n\n`;
  md += `- ${blockedBadge()}：插件已轮询配置的开放全文来源并重试，但仍无法取得或解析全文。它是工程状态，不得伪装成 YELLOW/RED，也不得通过更换 claim 或论文来消除。\n\n`;

  md += `### 质量检查\n\n`;
  md += `- **最低证据数要求**：${stats.total >= 15 ? "通过" : "未通过"}（${stats.total}/15）\n`;
  md += `- **外部英文文献要求**：${stats.external >= 6 ? "通过" : "未通过"}（${stats.external}/6）\n`;
  md += `- **是否存在推理性/未验证 claim**：${stats.yellow > 0 ? "有，已标 YELLOW" : "未发现或未记录；若报告包含新假设、预期收益或方法迁移，应复核是否误标 GREEN"}\n\n`;

  md += `### 逐条证据核验\n\n`;

  for (const cit of session.verified_citations) {
    // CHANGE 1: Show full claim instead of truncated preview
    const claimText = cit.claim || "(No claim)";
    md += `#### ${evidenceStatusBadge(cit)} ${cit.citation_id}: ${claimText}\n\n`;
    md += `**引用来源**：${cit.cited_source || "(无来源)"}\n\n`;
    md += `**来源类型**：${evidenceSourceType(cit) === "PDF" ? "上传 PDF 内证据" : "外部英文文献全文"}\n\n`;
    md += `**证据位置 / 上下文**：${cit.context || "(无上下文)"}\n\n`;
    md += `**判定**：${evidenceStatusBadge(cit)}（支持度：${(cit.support_level * 100).toFixed(0)}%）\n\n`;
    md += `**核验状态**：${cit.verification_status || "VERIFIED"}\n\n`;
    if (cit.fulltext_path) md += `**实际核验全文**：\`${cit.fulltext_path}\`\n\n`;
    if (cit.evidence_excerpts?.length) {
      md += `**实际全文证据片段**：\n\n`;
      for (const excerpt of cit.evidence_excerpts) {
        md += `- 第 ${excerpt.page_number} 页（BM25 ${Number(excerpt.bm25_score || 0).toFixed(2)}，向量 ${(Number(excerpt.vector_score || 0) * 100).toFixed(0)}%，召回 ${(excerpt.retrieval_sources || ["lexical"]).join("+")}）：${excerpt.text.replace(/\n/g, " ").slice(0, 500)}\n`;
      }
      md += `\n`;
    }

    // CHANGE 2: Classify non-GREEN citations
    if (cit.verification_status === "BLOCKED") {
      md += `**问题类型**：Full-text retrieval blocked\n\n`;
    } else if (cit.verification_status === "IDENTITY_CONFLICT") {
      md += `**问题类型**：IDENTITY_CONFLICT（下载文件与目标论文身份不一致，污染缓存已删除）\n\n`;
    } else if (cit.verdict !== "GREEN") {
      const errorType = classifyErrorType(cit.verification_reason || "");
      md += `**问题类型**：${errorType}\n\n`;
    }

    md += `**判定理由**：${cit.verification_reason || "(无理由)"}\n\n`;

    if (cit.actual_source_title) {
      md += `**实际核验来源**：[${cit.actual_source_title}](${cit.actual_source_url || "#"})\n\n`;
    }

    md += `---\n\n`;
  }

  // CHANGE 3: Add Evidence Table
  md += `### Evidence Table\n\n`;
  md += `| Case ID | Claim | 来源类型 | Cited Evidence / URL | Verdict | 问题类型 | Explanation |\n`;
  md += `|---------|-------|-------------|----------------|---------|------------|-------------|\n`;

  for (const cit of session.verified_citations) {
    const caseId = cit.citation_id;
    const claim = (cit.claim || "").replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 80) + "...";
    const evidenceText = [cit.cited_source, cit.actual_source_url].filter(Boolean).join(" | URL: ");
    const evidence = evidenceText.replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 120) + (evidenceText.length > 120 ? "..." : "");
    const sourceType = evidenceSourceType(cit) === "PDF" ? "上传 PDF 内证据" : "外部英文文献全文";
    const verdict = evidenceStatusBadge(cit);
    const errorType = cit.verification_status === "BLOCKED"
      ? "Full-text retrieval blocked"
      : cit.verification_status === "IDENTITY_CONFLICT"
        ? "IDENTITY_CONFLICT"
      : cit.verdict !== "GREEN"
        ? classifyErrorType(cit.verification_reason || "")
        : "N/A";
    const explanation = (cit.verification_reason || "").replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 100) + "...";

    md += `| ${caseId} | ${claim} | ${sourceType} | ${evidence} | ${verdict} | ${errorType} | ${explanation} |\n`;
  }

  md += `\n`;

  return md;
}

// Helper function to classify error types for non-GREEN citations
function classifyErrorType(reason: string): string {
  const lowerReason = reason.toLowerCase();

  // 1. Unsupported Claim: no material supports the conclusion
  if (lowerReason.includes("abstract not available") ||
      lowerReason.includes("cannot confirm") ||
      lowerReason.includes("no content") ||
      lowerReason.includes("llm verification failed")) {
    return "Unsupported Claim";
  }

  // 2. Contradiction: conclusion conflicts with material
  if (lowerReason.includes("contradict") ||
      lowerReason.includes("opposite") ||
      lowerReason.includes("conflicts with") ||
      lowerReason.includes("does not support")) {
    return "Contradiction";
  }

  // 3. Overclaim: material supports weaker conclusion
  if (lowerReason.includes("abstract only") ||
      lowerReason.includes("lacks sufficient detail") ||
      lowerReason.includes("cannot be fully verified") ||
      lowerReason.includes("likely accurate for the full paper") ||
      lowerReason.includes("does not explicitly")) {
    return "Overclaim";
  }

  // 4. Mis-citation: related but doesn't support specific conclusion
  if (lowerReason.includes("relevant") ||
      lowerReason.includes("related") ||
      lowerReason.includes("does not specifically") ||
      lowerReason.includes("general claim")) {
    return "Mis-citation";
  }

  // Default: Unsupported Claim
  return "Unsupported Claim";
}

function citationContainsMultiplePapers(citedSource: string): boolean {
  const dois = new Set(
    [...citedSource.matchAll(/10\.\d{4,9}\/[-._;()/:a-z0-9]+/gi)]
      .map((match) => normalizeDoi(match[0]))
      .filter(Boolean),
  );
  const arxivIds = new Set(
    [...citedSource.matchAll(/(?:arxiv\s*:\s*|arxiv\.org\/(?:abs|pdf)\/)(\d{4}\.\d{4,5})(?:v\d+)?/gi)]
      .map((match) => normalizeArxiv(match[1]))
      .filter(Boolean),
  );
  const quotedTitles = [...citedSource.matchAll(/["“](.{12,220}?)[”"]/g)]
    .map((match) => normalizeTitleForMatch(match[1]))
    .filter(Boolean);
  return dois.size > 1
    || arxivIds.size > 1
    || new Set(quotedTitles).size > 1
    || /;\s*[^;]{8,}\b(?:19|20)\d{2}\b/.test(citedSource);
}

function deterministicAtomicClaimFallback(claim: string): string[] {
  const sentencePieces = claim
    .split(/(?<=[。！？.!?;；])\s+|[;；]+/u)
    .map((piece) => piece.trim().replace(/[。；;]+$/, ""))
    .filter((piece) => piece.length >= 8);
  if (sentencePieces.length > 1) return sentencePieces;

  const subject = claim.match(/^(.{1,48}?)(?=使用|采用|提出|通过|利用|将|在|证明|表明|报告|显示|构造|实现)/u)?.[1]?.trim();
  const conjunctionPieces = claim
    .split(/(?:，|,)?\s*(?:并且|并在|并通过|并利用|并将|同时|此外|而且|以及|且还|因此|从而| and | while | whereas | therefore | thereby )/iu)
    .map((piece) => piece.trim().replace(/[。；;]+$/, ""))
    .filter((piece) => piece.length >= 6)
    .map((piece, index) => (
      index > 0 && subject && !piece.startsWith(subject)
        ? `${subject}${piece}`
        : piece
    ));
  return conjunctionPieces.length > 1 ? conjunctionPieces : [claim.trim()];
}

async function splitAtomicClaims(claim: string): Promise<string[]> {
  const normalized = claim.trim();
  const likelyCompound = normalized.length > 90
    || /[;；。]\s*\S{8,}/u.test(normalized)
    || /(?:并且|并在|并通过|并利用|并将|同时|此外|而且|以及|且还|因此|从而|并可| and | while | whereas | therefore | thereby )/iu.test(normalized)
    || /[，,]\s*\S{8,}(?:可以|能够|导致|提高|降低|支持|证明|表明|shows?|improves?|reduces?|causes?|supports?)/iu.test(normalized);
  if (!likelyCompound) return [normalized];
  try {
    const response = await callLLM(`Split the following scientific statement into minimal atomic claims.
Each output claim must contain exactly one independently verifiable proposition.
Preserve names, numbers, qualifiers, negations, and causal direction.
Do not add facts and do not rewrite one proposition into several stylistic variants.
Return JSON only: {"claims":["...", "..."]}.

Statement: ${normalized}`, 0);
    const match = response.replace(/^\uFEFF/, "").match(/\{[\s\S]*\}/);
    if (!match) return deterministicAtomicClaimFallback(normalized);
    const parsed = JSON.parse(match[0]);
    const claims = Array.isArray(parsed.claims)
      ? parsed.claims.map((item: any) => String(item).trim()).filter((item: string) => item.length >= 8)
      : [];
    if (claims.length > 1) return [...new Set(claims)].slice(0, 8);
    return deterministicAtomicClaimFallback(normalized);
  } catch {
    return deterministicAtomicClaimFallback(normalized);
  }
}

function normalizePageHints(value: unknown, context = ""): number[] {
  const explicit = Array.isArray(value)
    ? value.map(Number).filter((page) => Number.isInteger(page) && page > 0)
    : [];
  const contextual = [...context.matchAll(/(?:page|pages|p\.|第)\s*(\d{1,4})/gi)]
    .map((match) => Number(match[1]))
    .filter((page) => Number.isInteger(page) && page > 0);
  return [...new Set([...explicit, ...contextual])].slice(0, 12);
}

function resolveCitationSourceType(
  requestedType: CitationSourceType,
  citedSource: string,
  session: EvidenceSession,
): { source_type: CitationSourceType; corrected: boolean; reason?: string } {
  if (requestedType !== "uploaded_pdf" || !session.source_document) {
    return { source_type: requestedType, corrected: false };
  }
  const sourceFrontMatter = session.source_document.pages.slice(0, 2).map((page) => page.text).join("\n");
  const sourceIdentityText = `${session.source_paper}\n${sourceFrontMatter}`;
  const citedDoi = normalizeDoi(extractDOI(citedSource) || undefined);
  const citedArxiv = normalizeArxiv(extractArxivId(citedSource) || undefined);
  const sourceDois = extractDocumentDois(sourceIdentityText);
  const sourceArxivIds = extractDocumentArxivIds(sourceIdentityText);
  if (citedDoi && sourceDois.length > 0 && !sourceDois.includes(citedDoi)) {
    return {
      source_type: "external_literature",
      corrected: true,
      reason: `source_type corrected: cited DOI ${citedDoi} differs from uploaded PDF identity`,
    };
  }
  if (citedArxiv && sourceArxivIds.length > 0 && !sourceArxivIds.includes(citedArxiv)) {
    return {
      source_type: "external_literature",
      corrected: true,
      reason: `source_type corrected: cited arXiv ${citedArxiv} differs from uploaded PDF identity`,
    };
  }
  const quotedTitle = citedSource.match(/["“](.{12,220}?)[”"]/)?.[1]?.trim();
  const standaloneTitle = !/[;,；]/.test(citedSource)
    && !/(?:19|20)\d{2}|https?:\/\/|doi:|arxiv:/i.test(citedSource)
    && citedSource.trim().length >= 12
      ? citedSource.trim()
      : undefined;
  const citedTitle = quotedTitle
    || standaloneTitle
    || extractTitle(citedSource)?.trim();
  if (citedTitle) {
    const declaredSourceTitle = String(session.source_paper || "").trim();
    const declaredLooksLikeTitle = declaredSourceTitle.length >= 12
      && !/[\\/]/.test(declaredSourceTitle)
      && !/\.pdf$/i.test(declaredSourceTitle);
    if (declaredLooksLikeTitle && titleSimilarity(citedTitle, declaredSourceTitle) < 0.55) {
      return {
        source_type: "external_literature",
        corrected: true,
        reason: `source_type corrected: cited title differs from declared uploaded-paper title`,
      };
    }
    const coverage = expectedTitleCoverage(citedTitle, sourceFrontMatter);
    if (coverage < 0.58) {
      return {
        source_type: "external_literature",
        corrected: true,
        reason: `source_type corrected: cited title has only ${(coverage * 100).toFixed(0)}% coverage in uploaded PDF front matter`,
      };
    }
  }
  return { source_type: requestedType, corrected: false };
}


// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?Tools 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻?

function createTools(api: any) {
  return [
    // 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?1. start_evidence_tracking 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾?
    (ctx: any) => ({
      name: "start_evidence_tracking",
      description:
        "Start Evidence Tracking: begin a traceable evidence session before generating research ideas or conclusions. Use this before writing the final report.",
      parameters: Type.Object({
        source_paper: Type.String({ description: "Title or path of the source paper being analyzed" }),
        source_pdf_path: Type.String({ description: "Absolute local path of the PDF uploaded by the user. The plugin will parse and audit this exact file." }),
        idea_title: Type.String({ description: "Title of the research idea you're about to generate" }),
      }),
      async execute(_toolCallId: string, params: any) {
        const { source_paper, source_pdf_path, idea_title } = params;

        // Auto-close previous session if exists
        if (currentSession && currentSession.is_active) {
          console.log(`[evidence-tracker] Auto-closing previous session: ${currentSession.session_id}`);
          currentSession.is_active = false;
        }

        // A fresh task never inherits downloaded full text from an older or
        // crashed task. Canonical metadata and known source URLs are retained.
        const startingCacheCleanup = await clearEvidenceFulltextCache();

        let sourceDocument: ParsedDocument;
        try {
          sourceDocument = await parsePdfDocument(source_pdf_path);
        } catch (error: any) {
          return { success: false, error: `Failed to parse uploaded PDF: ${error.message}` };
        }

        currentSession = {
          session_id: generateSessionId(),
          source_paper,
          idea_title,
          started_at: new Date().toISOString(),
          citations: [],
          verified_citations: [],
          source_document: sourceDocument,
          is_active: true,
        };

        return {
          success: true,
          session_id: currentSession.session_id,
          parsed_pdf_pages: sourceDocument.page_count,
          parsed_pdf_sha256: sourceDocument.sha256,
          cache_cleanup_before_session: startingCacheCleanup,
          message: `Evidence tracking started and the uploaded PDF was parsed. Use record_citation() with an explicit source_type for every claim.`,
        };
      },
    }),

    // 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?2. record_citation 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻?
    (ctx: any) => ({
      name: "search_literature",
      description:
        "Multi-source academic literature discovery for research ideas. Searches arXiv, PubMed, Europe PMC, OpenAlex, CrossRef, Semantic Scholar, and DBLP in parallel. Results are merged into one persistent canonical-paper registry by DOI, arXiv, PMID/PMCID, and normalized title. Results are candidates only; record_citation and verify_evidence_chain independently download and audit full text before assigning a verdict.",
      parameters: Type.Object({
        query: Type.String({ description: "English scholarly search query, e.g. paper title, method name, or claim keywords" }),
        top_k: Type.Optional(Type.Number({ description: "Maximum number of results to return, default 5" })),
      }),
      async execute(_toolCallId: string, params: any) {
        const query = String(params.query || "").trim();
        const topK = Math.max(1, Math.min(15, Number(params.top_k || 10)));

        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() before search_literature().",
          };
        }

        if (!query) {
          return {
            success: false,
            error: "query is required.",
          };
        }

        const search = await searchLiteratureDetailed(currentSession.session_id, query, topK);

        return {
          success: search.results.length > 0,
          query,
          results: search.results,
          providers_tried: search.providers_tried,
          providers_succeeded: search.providers_succeeded,
          errors: search.errors,
          cache_hit: search.cache_hit,
          cache_scope: "current evidence session",
          session_id: currentSession.session_id,
          registry_path: LITERATURE_REGISTRY_PATH,
          search_runs_path: LITERATURE_SEARCH_RUNS_PATH,
          deduplication: "DOI > arXiv > PMID/PMCID > normalized title with compatible year",
          message: search.results.length > 0
            ? `${search.cache_hit ? "Reused" : "Found"} ${search.results.length} canonical literature results ${search.cache_hit ? "from this evidence session's query cache" : `from ${search.providers_succeeded.join(", ")}`}. A new evidence session always performs a fresh external search. Duplicate database hits were merged and saved to the literature registry.`
            : `No literature results found after trying ${search.providers_tried.join(", ")}. Errors: ${search.errors.join("; ")}`,
        };
      },
    }),

    (ctx: any) => ({
      name: "record_citation",
      description:
        "Record Citation: record one precise claim and explicitly declare whether it comes from the uploaded PDF or external literature. This declaration selects the audit path but never determines the verdict.",
      parameters: Type.Object({
        claim: Type.String({ description: "The claim or statement you're making" }),
        source_type: Type.Union([
          Type.Literal("uploaded_pdf"),
          Type.Literal("external_literature"),
        ], { description: "uploaded_pdf for the user's source PDF; external_literature for another paper" }),
        cited_source: Type.String({ description: "The source you're citing. should include verified DOI/arXiv when available; otherwise use title, authors, year, venue, and official URL. Never guess IDs" }),
        source_url: Type.Optional(Type.String({ description: "Verified official URL or direct PDF URL when available" })),
        context: Type.String({ description: "Context where this citation appears (use empty string '' if no context)" }),
        page_hint: Type.Optional(Type.Array(Type.Number(), { description: "Likely PDF page numbers. Hints prioritize retrieval but never bypass full-text search." })),
        section_hint: Type.Optional(Type.String({ description: "Likely section, table, figure, theorem, or appendix name. It is a retrieval hint, not evidence." })),
        replace_citation_id: Type.Optional(Type.String({ description: "Only correct metadata or URLs for the same claim, source type, and paper. It cannot replace a RED/BLOCKED item with a different claim or paper." })),
      }),
      async execute(_toolCallId: string, params: any) {
        const { claim, source_type, cited_source, source_url, context, page_hint, section_hint, replace_citation_id } = params;

        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() first.",
          };
        }

        const replacementIndex = replace_citation_id
          ? currentSession.citations.findIndex((item) => item.citation_id === replace_citation_id)
          : -1;
        if (replace_citation_id && replacementIndex < 0) {
          return {
            success: false,
            error: `Citation ${replace_citation_id} was not found and cannot be replaced.`,
          };
        }

        if (citationContainsMultiplePapers(cited_source)) {
          return {
            success: false,
            error: "MULTIPLE_SOURCES_REJECTED: one record_citation call may cite exactly one paper. Split the papers into separate atomic claims and calls.",
          };
        }

        const atomicClaims = await splitAtomicClaims(String(claim || ""));
        if (replace_citation_id && atomicClaims.length !== 1) {
          return {
            success: false,
            error: "ATOMIC_REPLACEMENT_REQUIRED: a replacement must contain exactly one atomic claim.",
          };
        }
        const sourceDecision = resolveCitationSourceType(source_type, cited_source, currentSession);
        const normalizedPages = normalizePageHints(page_hint, context || "");
        const parentId = atomicClaims.length > 1
          ? `ATOM-${Date.now().toString(36)}-${stableTextHash(String(claim)).slice(0, 5)}`
          : undefined;
        const citations = atomicClaims.map((atomicClaim, index): Citation => ({
          citation_id: replacementIndex >= 0
            ? replace_citation_id
            : generateCitationId(currentSession!.citations.length + index),
          claim: atomicClaim,
          cited_source,
          context: [
            context || "",
            sourceDecision.reason || "",
          ].filter(Boolean).join(" | "),
          source_type: sourceDecision.source_type,
          source_url,
          page_hint: normalizedPages,
          section_hint: String(section_hint || "").trim() || undefined,
          atomic_parent_id: parentId,
          recorded_at: new Date().toISOString(),
        }));

        if (replacementIndex >= 0) {
          const citation = citations[0];
          const replacementError = validateCitationReplacement(
            currentSession.citations[replacementIndex],
            citation,
          );
          if (replacementError) {
            return {
              success: false,
              error: `CITATION_REPLACEMENT_REJECTED: ${replacementError}. A verification result must remain attached to its original claim and paper. RED/BLOCKED evidence cannot be replaced with a different claim, source type, or publication.`,
            };
          }
          currentSession.citations[replacementIndex] = citation;
          currentSession.verified_citations = currentSession.verified_citations
            .filter((item) => item.citation_id !== replace_citation_id);
        } else {
          currentSession.citations.push(...citations);
        }

        return {
          success: true,
          citation_id: citations[0].citation_id,
          citation_ids: citations.map((citation) => citation.citation_id),
          atomic_claims: citations.map((citation) => citation.claim),
          atomic_claim_count: citations.length,
          total_citations: currentSession.citations.length,
          replaced: replacementIndex >= 0,
          source_type_requested: source_type,
          source_type_effective: sourceDecision.source_type,
          source_type_corrected: sourceDecision.corrected,
          message: replacementIndex >= 0
            ? `Citation ${citations[0].citation_id} replaced. Run verify_evidence_chain() again.`
            : citations.length > 1
              ? `Compound statement split into ${citations.length} atomic citations: ${citations.map((citation) => citation.citation_id).join(", ")}.`
              : `Citation recorded. Continue generating your idea and record more citations as needed.`,
        };
      },
    }),

    // 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?3. verify_evidence_chain 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮?
    (ctx: any) => ({
      name: "verify_evidence_chain",
      description:
        "Verify Evidence Chain: verify all recorded citations and classify them as GREEN (direct support), YELLOW (inference/partial support), or RED (wrong source/no evidence/contradiction).",
      parameters: Type.Object({}),
      async execute(_toolCallId: string, params: any) {
        if (!currentSession || !currentSession.is_active) {
          return {
            success: false,
            error: "No active evidence tracking session. Call start_evidence_tracking() first.",
          };
        }

        if (currentSession.citations.length === 0) {
          return {
            success: false,
            error: "No citations recorded yet. Use record_citation() to record citations first.",
          };
        }

        // Verification is idempotent: every run replaces prior results instead of
        // accumulating stale BLOCKED/RED entries from earlier attempts.
        currentSession.verified_citations = [];

        // Verify each citation with new logic
        for (const citation of currentSession.citations) {
          let verificationResult: {
            verdict: VerificationVerdict | null;
            reason: string;
            support_level: number;
            actual_source_title?: string;
            actual_source_url?: string;
            verification_status?: VerificationStatus;
            evidence_excerpts?: EvidenceExcerpt[];
            fulltext_path?: string;
          };

          const sourceDecision = resolveCitationSourceType(
            citation.source_type,
            citation.cited_source,
            currentSession,
          );
          if (sourceDecision.corrected) {
            citation.source_type = sourceDecision.source_type;
            citation.context = [citation.context, sourceDecision.reason].filter(Boolean).join(" | ");
          }

          if (citation.source_type === "uploaded_pdf") {
            if (!currentSession.source_document) {
              verificationResult = {
                verdict: null,
                reason: "上传 PDF 全文解析状态缺失，核验流程阻塞，未对 claim 作真实性裁决。",
                support_level: 0,
                verification_status: "BLOCKED",
              };
            } else {
              try {
                const result = await verifyAgainstFullText(
                  citation.claim,
                  citation.cited_source,
                  currentSession.source_document,
                  currentSession.idea_title,
                  {
                    page_hint: citation.page_hint,
                    section_hint: citation.section_hint,
                  },
                );
                verificationResult = {
                  verdict: result.verdict,
                  reason: `已实际打开用户上传 PDF 并逐页定位证据。${result.reason}`,
                  support_level: result.confidence,
                  actual_source_title: currentSession.source_paper,
                  actual_source_url: citation.source_url || sourceUrlFromText(currentSession.source_paper),
                  verification_status: "VERIFIED",
                  evidence_excerpts: result.excerpts,
                  fulltext_path: currentSession.source_document.file_path,
                };
              } catch (error: any) {
                verificationResult = {
                  verdict: null,
                  reason: `上传 PDF 全文审核阻塞，未对 claim 作真实性裁决：${error.message}`,
                  support_level: 0,
                  verification_status: "BLOCKED",
                };
              }
            }
          } else {
            verificationResult = await verifyCitation(
              citation.claim,
              `${citation.cited_source} ${citation.source_url || ""}`,
              [],
              currentSession.idea_title,
              citation.citation_id,
              {
                page_hint: citation.page_hint,
                section_hint: citation.section_hint,
              },
            );
          }

          const verdictEmoji = verificationResult.verdict
            ? verdictBadge(verificationResult.verdict)
            : blockedBadge();

          const verifiedCitation: VerifiedCitation = {
            ...citation,
            verdict: verificationResult.verdict,
            verdict_emoji: verdictEmoji,
            verification_reason: verificationResult.reason,
            actual_source_title: verificationResult.actual_source_title,
            actual_source_url: verificationResult.actual_source_url,
            support_level: verificationResult.verdict === "RED" || verificationResult.verdict === null
              ? 0
              : verificationResult.support_level,
            verification_status: verificationResult.verification_status || "VERIFIED",
            evidence_excerpts: verificationResult.evidence_excerpts,
            fulltext_path: verificationResult.fulltext_path,
          };

          currentSession.verified_citations.push(verifiedCitation);
        }

        const blocked = currentSession.verified_citations.filter((citation) => citation.verification_status === "BLOCKED");
        const completed = currentSession.verified_citations.filter((citation) => citation.verification_status !== "BLOCKED");
        const stats = {
          total: currentSession.verified_citations.length,
          adjudicated: completed.length,
          green: completed.filter((c) => c.verdict === "GREEN").length,
          yellow: completed.filter((c) => c.verdict === "YELLOW").length,
          red: completed.filter((c) => c.verdict === "RED").length,
          blocked: blocked.length,
        };
        return {
          success: true,
          verification_complete: blocked.length === 0,
          session_id: currentSession.session_id,
          summary_stats: stats,
          verified_citations: currentSession.verified_citations,
          blocked_citations: blocked.map((citation) => ({ citation_id: citation.citation_id, reason: citation.verification_reason })),
          message: `Verification finished. ${stats.green} GREEN, ${stats.yellow} YELLOW, ${stats.red} RED, ${stats.blocked} BLOCKED. BLOCKED is independent and is not included in GREEN/YELLOW/RED totals.`,
        };
      },
    }),

    // 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?4. generate_evidence_report 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾?
    (ctx: any) => ({
      name: "generate_evidence_report",
      description:
        "Generate Evidence Report: create the only valid final Chinese Markdown report after verify_evidence_chain. The report has two parts: 1) three research ideas and their evidence; 2) complete per-citation evidence-chain verification details. Never substitute a manually written summary when this tool returns an error.",
      parameters: Type.Object({
        output_path: Type.Optional(Type.String({ description: "Optional .md path to save the report as C:\\\\Users\\\\David\\\\.openclaw\\\\workspace\\\\<research_topic>_evidence.md. PDF output is disabled." })),
        ideas_markdown: Type.Optional(Type.String({ description: "Chinese Markdown for Part 1. Must include exactly three ideas, each with title, core hypothesis, innovations, key claims/evidence table, and supporting literature list." })),
      }),
      async execute(_toolCallId: string, params: any) {
        const { output_path, ideas_markdown } = params;

        if (!currentSession) {
          return {
            success: false,
            error: "No evidence tracking session found.",
          };
        }

        if (currentSession.verified_citations.length === 0) {
          return {
            success: false,
            error: "No verified citations yet. Call verify_evidence_chain() first.",
          };
        }

        const externalCitations = currentSession.verified_citations
          .filter((citation) => citation.source_type === "external_literature");
        const externalEvidenceCount = externalCitations.length;
        const literatureRegistry = await loadLiteratureRegistry();
        const uniqueExternalSourceCount = new Set(
          externalCitations.map(citation => externalSourceIdentity(citation, literatureRegistry)),
        ).size;
        const totalCitationCount = currentSession.verified_citations.length;
        const blockedCitations = currentSession.verified_citations.filter((citation) => citation.verification_status === "BLOCKED");

        const qualityWarnings = [
          totalCitationCount < 15
            ? `Evidence chain is thinner than the recommended target (${totalCitationCount}/15 citations).`
            : "",
          uniqueExternalSourceCount < 6
            ? `External literature diversity is below the recommended target (${uniqueExternalSourceCount}/6 distinct papers across ${externalEvidenceCount} citations).`
            : "",
          blockedCitations.length > 0
            ? `${blockedCitations.length} citations remain BLOCKED after multi-source full-text retrieval attempts and are preserved transparently in the report.`
            : "",
        ].filter(Boolean);

        const markdown = buildEvidenceReport(currentSession, ideas_markdown || "");

        // Save to file if path provided
        if (output_path) {
          const { writeFile } = await import("fs/promises");
          if (String(output_path).toLowerCase().endsWith(".pdf")) {
            return {
              success: false,
              error: "PDF output is disabled. Use a .md output_path ending with <研究方向>_evidence.md.",
            };
          } else {
            await writeFile(output_path, markdown, "utf-8");
          }
        }

        // ========================================
        // NEW: Save to JSON memory file
        // ========================================
        try {
          const { readFile, writeFile, mkdir } = await import("fs/promises");
          const { dirname } = await import("path");

          // Memory file path
          const memoryPath = "C:\\\\Users\\\\David\\\\.openclaw\\\\workspace\\\\evidence_chain_memory.json";

          // Ensure directory exists
          await mkdir(dirname(memoryPath), { recursive: true });

          // Read existing memory or create new array
          let memoryRecords: any[] = [];
          try {
            const existingContent = await readFile(memoryPath, "utf-8");
            memoryRecords = JSON.parse(existingContent);
          } catch {
            // File doesn't exist or is invalid, start fresh
            memoryRecords = [];
          }

          // Build memory record
          const memoryRecord = {
            session_id: currentSession.session_id,
            timestamp: currentSession.started_at,
            source_paper: currentSession.source_paper,
            idea_title: currentSession.idea_title,
            ideas: currentSession.citations.map((cit) => ({
              claim: cit.claim,
              cited_source: cit.cited_source,
              context: cit.context,
            })),
            evidence_chain: currentSession.verified_citations.map((ver) => ({
              citation_id: ver.citation_id,
              claim: ver.claim,
              cited_source: ver.cited_source,
              context: ver.context,
              verdict: ver.verdict,
              verification_status: ver.verification_status,
              verdict_emoji: evidenceStatusBadge(ver),
              reason: ver.verification_reason,
              support_level: ver.support_level,
              actual_source_title: ver.actual_source_title,
              actual_source_url: ver.actual_source_url,
            })),
            summary_stats: {
              total_citations: currentSession.verified_citations.length,
              green: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "GREEN").length,
              yellow: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "YELLOW").length,
              red: currentSession.verified_citations.filter((v) => v.verification_status !== "BLOCKED" && v.verdict === "RED").length,
              blocked: currentSession.verified_citations.filter((v) => v.verification_status === "BLOCKED").length,
            },
          };

          // Append to memory
          memoryRecords.push(memoryRecord);

          // Save back to file
          await writeFile(memoryPath, JSON.stringify(memoryRecords, null, 2), "utf-8");

          console.log(`闂?Saved to memory: ${memoryPath}`);
        } catch (err: any) {
          console.error(`闂?Failed to save to memory:`, err.message);
          // Don't fail the whole operation if memory save fails
        }
        // ========================================

        let cacheCleanup = { deleted_files: 0, cleared_records: 0 };
        try {
          cacheCleanup = await clearEvidenceFulltextCache();
        } catch (error: any) {
          qualityWarnings.push(`Evidence report was generated, but post-session cache cleanup failed: ${error.message}`);
        }

        // Mark session as complete and archive it
        currentSession.is_active = false;
        sessionHistory.push(currentSession);
        const completedSessionId = currentSession.session_id;
        currentSession = null;

        return {
          success: true,
          session_id: completedSessionId,
          markdown_report: markdown,
          output_path: output_path ?? null,
          blocked_citations: blockedCitations.map((citation) => ({
            citation_id: citation.citation_id,
            reason: citation.verification_reason,
          })),
          cache_cleanup: cacheCleanup,
          quality_warnings: qualityWarnings,
          message: qualityWarnings.length
            ? `Evidence chain report generated with transparent quality warnings: ${qualityWarnings.join(" ")}`
            : "Evidence chain report generated successfully.",
        };
      },
    }),

    // 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?5. get_session_status 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻?
    (ctx: any) => ({
      name: "get_session_status",
      description:
        "Get Session Status: check active evidence tracking session and recorded citation count.",
      parameters: Type.Object({}),
      async execute(_toolCallId: string, params: any) {
        if (!currentSession) {
          return {
            success: true,
            is_active: false,
            message: "No active evidence tracking session.",
            session_history_count: sessionHistory.length,
          };
        }

        return {
          success: true,
          is_active: currentSession.is_active,
          session_id: currentSession.session_id,
          source_paper: currentSession.source_paper,
          idea_title: currentSession.idea_title,
          citations_recorded: currentSession.citations.length,
          citations_verified: currentSession.verified_citations.length,
          started_at: currentSession.started_at,
        };
      },
    }),
  ];
}

// 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾?Plugin Registration 闂傚倸鍊搁崐椋庣矆娓氣偓瀹曨垶宕稿Δ鈧崒銊︾節婵犲倻澧曠痪鎯ь煼閺岀喖宕滆鐢盯鏌ｉ幘鍐叉殻闁哄本绋栫粻娑㈠箼閸愨敩锔界箾鐎涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾闁哄洢鍨洪埛鎺懨归敐鍥剁劸闁哄棝浜堕弻娑樜熼懡銈囩厜閻庤娲橀崹鍧楃嵁濡偐纾兼俊顖滃帶鐢姊绘担渚劸缂佺粯鍔欒棟妞ゆ牗绋撻々鎻捨旈敐鍛殲闁抽攱鍨块弻娑㈠箛椤撶偟绁烽柣銏╁灛閸旀垿寮诲☉姘ｅ亾閿濆骸浜濈€规洖鐭傞弻锛勪沪閻ｅ睗褏鈧娲橀〃鍡楊嚗閸曨剛绡€濞达絽澹婂Λ婊堟⒒閸屾艾鈧绮堟笟鈧畷顖炲锤濡も偓閸屻劍绻濇繝鍌滃缁炬儳顭烽弻鐔煎礈瑜忕敮娑㈡煟閹惧啿鏆ｉ柡灞剧缁犳盯骞欓崘鈹附绻涚€涙鐭掔紒鐘崇墪椤繐煤椤忓嫮顦ㄩ梺鍦帛鐢帗娼忛崨瀛樷拺缂佸顑欓崕鎰版煙閻熺増鍠樼€殿喛顕ч鍏煎緞婵犲嫷妲┑鐘灱濞夋盯鏁冮敐鍡欑彾?

const evidenceTrackerPlugin = {
  id: "openclaw-evidence-tracker",
  name: "Scientific Evidence Chain Tracker",
  description:
    "闂傚倸鍊峰ù鍥х暦閸偅鍙忛柡澶嬪殮濞差亝鏅插璺侯儏閳ь剙娼￠弻銊╁即濡も偓娴滈箖姊烘导娆戝埌闁诲繑姘ㄧ划顓㈡偄閻撳海鍔﹀銈嗗笒鐎氼剟鎷戦悢鐑樺枑闁哄啫鐗忓畵渚€鏌熸潏鍓х暠缂佺姵绋掗妵鍕箻鐠哄搫澹夋繛鏉戝悑閹瑰洤顫?(Evidence Chain Tracker): Monitors and verifies citations when OpenClaw agent generates research ideas. Records each citation, searches academic databases, and produces color-coded verification reports (濠电姷顣藉Σ鍛村磻閹捐泛绶ゅù鐘差儏閻ゎ喖霉閸忓吋缍戦柛?green / 濠电姷顣藉Σ鍛村磻閹捐泛绶ゅù鐘差儏閻ゎ喖霉閸忓吋缍戦柛?yellow / 濠电姷顣藉Σ鍛村磻閹捐泛绶ゅù鐘差儏閻ゎ喗銇勯弽顐粶婵?red).",
  kind: "tools" as const,

  register(api: any) {
    api.logger.info("evidence-tracker: initializing plugin");

    // Store api reference for LLM calls
    pluginApi = api;

    const tools = createTools(api);

    const toolMetadata = [
      { name: "start_evidence_tracking" },
      { name: "search_literature" },
      { name: "record_citation" },
      { name: "verify_evidence_chain" },
      { name: "generate_evidence_report" },
      { name: "get_session_status" },
    ];
    for (let i = 0; i < tools.length; i++) {
      api.registerTool(tools[i], toolMetadata[i]);
    }
    api.logger.info(`evidence-tracker: registered ${tools.length} tools`);
  },
};

export default evidenceTrackerPlugin;
