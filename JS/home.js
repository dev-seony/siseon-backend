document.addEventListener('DOMContentLoaded', () => {
    // 1. 챗봇 토글 로직 (기존 코드)
    const chatbot = document.querySelector(".chatbot-fixed");
    const hero = document.querySelector("#hero");

    function toggleChatbot() {
        if (!hero || !chatbot) return;

        const heroRect = hero.getBoundingClientRect();
        if (heroRect.bottom > 0) {
            chatbot.style.display = "none";
        } else {
            chatbot.style.display = "block";
        }
    }

    window.addEventListener("scroll", toggleChatbot);
    window.addEventListener("load", toggleChatbot);

    // ----------------------------------------------------


    // 2. 로그인 상태 처리 로직
    const authStatusElement = document.getElementById('auth-status');
    if (!authStatusElement) {
        console.warn('auth-status 요소를 찾을 수 없습니다.');
        return;
    }

    fetch('/check-auth')
        .then(response => {
            // 서버 응답이 200이 아니면 JSON 파싱 전에 에러 처리 가능
            if (!response.ok) {
                console.error("인증 상태 확인 요청 실패:", response.status);
                throw new Error('인증 상태 확인 실패');
            }
            return response.json();
        })
        .then(data => {
            if (data.isLoggedIn) {
                // 🌟 로그인 상태일 때 (배너 내용 교체)
                authStatusElement.innerHTML = `
                    <span class="auth-text">${data.nickname}님</span>
                    <a href="/mypage.html" class="btn-link">내 정보</a>
                    <button id="logout-button" class="btn-logout">로그아웃</button>
                `;

                // 로그아웃 버튼 이벤트 리스너 추가
                document.getElementById('logout-button').addEventListener('click', () => {
                    fetch('/logout', { method: 'POST' })
                        .then(res => {
                            if (res.ok) {
                                alert('로그아웃되었습니다.');
                                window.location.reload(); // 로그아웃 후 새로고침하여 상태 반영
                            } else {
                                alert('로그아웃 실패');
                            }
                        });
                });

            } else {
                // 로그아웃 상태일 때 (기존 HTML 유지 또는 명시적 설정)
                authStatusElement.innerHTML = `
                    <a class="btn" href="/login.html">로그인</a>
                    <a class="btn" href="/signup.html">회원가입</a>
                `;
            }
        })
        .catch(error => {
            console.error('인증 상태 처리 중 오류 발생:', error);
            // 오류 시 기본 로그인/회원가입 링크 유지
        });
});