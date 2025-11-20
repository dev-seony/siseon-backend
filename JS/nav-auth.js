// 공통 nav 인증 상태 처리 스크립트
document.addEventListener('DOMContentLoaded', () => {
    const authStatusElement = document.getElementById('auth-status');
    if (!authStatusElement) {
        console.warn('auth-status 요소를 찾을 수 없습니다.');
        return;
    }

    fetch('/check-auth')
        .then(response => {
            if (!response.ok) {
                console.error("인증 상태 확인 요청 실패:", response.status);
                throw new Error('인증 상태 확인 실패');
            }
            return response.json();
        })
        .then(data => {
            if (data.isLoggedIn) {
                // 로그인 상태일 때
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
                                window.location.reload();
                            } else {
                                alert('로그아웃 실패');
                            }
                        });
                });

            } else {
                // 로그아웃 상태일 때
                authStatusElement.innerHTML = `
                    <a class="btn" href="/login.html">로그인</a>
                    <a class="btn" href="/signup.html">회원가입</a>
                `;
            }
        })
        .catch(error => {
            console.error('인증 상태 처리 중 오류 발생:', error);
        });
});

