document.addEventListener('DOMContentLoaded', () => {
    const signupForm = document.getElementById('signupForm');
    
    // 아이디 필드 요소
    const userIdInput = document.getElementById('user_id');
    const checkIdButton = document.querySelector('.field.with-btn button:nth-of-type(1)');
    let isIdChecked = false; // 아이디 중복 확인 완료 여부
    
    // 별명 필드 요소
    const nicknameInput = document.getElementById('nickname');
    const checkNicknameButton = document.querySelector('.field.with-btn button:nth-of-type(2)');
    let isNicknameChecked = false; // 별명 중복 확인 완료 여부

    // 비밀번호 필드 요소
    const passwordInput = document.getElementById('password');
    const passwordConfirmInput = document.getElementById('password_confirm');

    // --- 1. 아이디 중복 확인 로직 ---
    checkIdButton.addEventListener('click', async () => {
        const userId = userIdInput.value;
        isIdChecked = false; // 재클릭 시 상태 초기화
        
        // 클라이언트 측 유효성 검사
        if (userId.length < 5 || userId.length > 20 || !/^[A-Za-z0-9]+$/.test(userId)) {
            alert('아이디는 영문과 숫자만 포함하여 5~20자여야 합니다.');
            return;
        }

        try {
            const response = await fetch(`/check-id?user_id=${userId}`);
            const data = await response.json();

            alert(data.message);
            
            if (data.isAvailable) {
                checkIdButton.textContent = '확인 완료 ✅';
                isIdChecked = true;
            } else {
                checkIdButton.textContent = '중복확인';
            }

        } catch (error) {
            console.error('아이디 중복 확인 오류:', error);
            alert('중복 확인 중 서버 오류가 발생했습니다.');
        }
    });
    
    // 입력값이 변경될 때 확인 상태 초기화 (재검사 유도)
    userIdInput.addEventListener('input', () => {
        isIdChecked = false;
        checkIdButton.textContent = '중복확인';
    });


    // --- 2. 별명 중복 확인 로직 ---
    checkNicknameButton.addEventListener('click', async () => {
        const nickname = nicknameInput.value;
        isNicknameChecked = false; // 재클릭 시 상태 초기화
        
        // 클라이언트 측 유효성 검사
        if (nickname.length < 2 || nickname.length > 20) {
            alert('별명은 2자 이상 20자 이하여야 합니다.');
            return;
        }

        try {
            const response = await fetch(`/check-nickname?nickname=${nickname}`); // server.js에 추가한 라우트
            const data = await response.json();

            alert(data.message);
            
            if (data.isAvailable) {
                checkNicknameButton.textContent = '확인 완료 ✅';
                isNicknameChecked = true;
            } else {
                checkNicknameButton.textContent = '중복확인';
            }

        } catch (error) {
            console.error('별명 중복 확인 오류:', error);
            alert('별명 중복 확인 중 서버 오류가 발생했습니다.');
        }
    });

    // 입력값이 변경될 때 확인 상태 초기화
    nicknameInput.addEventListener('input', () => {
        isNicknameChecked = false;
        checkNicknameButton.textContent = '중복확인';
    });


    // --- 3. 폼 제출 최종 유효성 검사 ---
    signupForm.addEventListener('submit', (event) => {
        
        // 1. 필수 약관 동의 검사 (required 속성을 이용해 브라우저 기본 검사 활용 가능)
        const requiredChecks = ['agree_age', 'agree_tos', 'agree_privacy'];
        for (const id of requiredChecks) {
            if (!document.getElementById(id).checked) {
                alert('[필수] 약관에 모두 동의해야 합니다.');
                event.preventDefault(); // 폼 제출 방지
                return;
            }
        }

        // 2. 비밀번호 일치 검사
        if (passwordInput.value !== passwordConfirmInput.value) {
            alert('비밀번호와 비밀번호 재확인이 일치하지 않습니다.');
            event.preventDefault();
            return;
        }

        // 3. 중복 확인 완료 검사
        if (!isIdChecked || !isNicknameChecked) {
            alert('아이디와 별명 중복 확인을 완료해 주세요.');
            event.preventDefault();
            return;
        }

        // 모든 검사 통과 시, 폼이 제출됨 (서버로 데이터 전송)
        alert('유효성 검사 통과! 서버로 데이터를 전송합니다.');
    });
});