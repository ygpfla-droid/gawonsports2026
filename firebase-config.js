// === Firebase 설정 파일 ===
// Firebase 콘솔 > 프로젝트 설정 > "내 앱" 섹션에서 복사한 값을 아래에 그대로 붙여넣으세요.
// 이 파일 이름을 firebase-config.js 로 바꾼 뒤 index.html과 같은 폴더에 두세요.

﻿ const firebaseConfig = {
    apiKey: "AIzaSyA1Gnobeo43yJ72ZiuN8NhJ0pBQMWKMKog",
    authDomain: "gawon-sports-2026.firebaseapp.com",
    databaseURL: "https://gawon-sports-2026-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "gawon-sports-2026",
    storageBucket: "gawon-sports-2026.firebasestorage.app",
    messagingSenderId: "687686084268",
    appId: "1:687686084268:web:a5957db17016515c9de109"
  };

firebase.initializeApp(firebaseConfig);
const db = firebase.database();
const auth = firebase.auth();


