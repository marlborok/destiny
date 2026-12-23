# 本命使用說明書（Destiny）

網站：https://marlborok.github.io/destiny/

各家版本不同，僅供參考。

把八字、紫微、西洋占星、印度占星、馬雅曆、易經與塔羅並排放在一起，看各派怎麼說同一個人、同一天。每句話都附出處，並分清哪些是可以觀測的事實、哪些是各派的主張、哪些是這個專案自己整理的。

不打分數，不把各派融成一個答案，也不替你做決定。

## 隱私

- 所有計算都在你的瀏覽器裡（網站版）或你的電腦上（本機版）進行，出生資料不會傳出去。
- 不使用 cookie，也不寫入瀏覽器儲存區。重新整理就清空。
- 網站放在 GitHub Pages，GitHub 會記錄訪客的 IP 位址。

## 在自己的電腦上執行

需要 Node.js 24 以上。

```
npm install
npm start          # 本機版，http://localhost:5178
npm test           # 測試
npm run preview    # 預覽網站版，http://localhost:5180/destiny/
```

推送到 `main` 分支後，GitHub 會先跑測試，通過才更新網站。

## 使用的資料

- 程式庫：[astronomy-engine](https://github.com/cosinekitty/astronomy)、[tyme4ts](https://github.com/6tail/tyme4ts)，皆為 MIT 授權。
- 牌面圖：1909 年萊德偉特塔羅，Pamela Colman Smith 繪，取自 Wikimedia Commons，標示公領域。
- 牌義對照：Waite, *The Pictorial Key to the Tarot*，1910 年初版，文字取自[維基文庫](https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot)，公領域。
- 五大人格題目：[IPIP](https://ipip.ori.org/)，公領域；繁體中文由 Sih-Ci Jhu 翻譯。
- 馬雅原文：《考阿的奇蘭巴蘭書》，C. Hermann Berendt 1868 年手抄本，[賓州大學圖書館](https://colenda.library.upenn.edu/catalog/81431-p3kw57t75)數位影像，標示在美國沒有著作權；並和 1789 年原書的影像核對。白話是本專案翻的，還沒有專家看過。
- 古籍引文的出處附在每一段旁邊。設計與查證的紀錄在 [PLAN.md](PLAN.md)。

這裡的內容用來學習與反思，不是醫療、法律或財務建議。
