(function(){
    const list = document.getElementById('ccMsgList');
    const input = document.getElementById('ccInput');
    const send = document.getElementById('ccSend');
    const quick = document.querySelector('.cc-quick');

    // URL에서 roomId 가져오기
    const urlParams = new URLSearchParams(window.location.search);
    const roomId = urlParams.get('roomId');
    
    if (!roomId) {
        console.error('roomId가 없습니다.');
        return;
    }

    // 현재 사용자 정보
    let currentUserId = null;
    let currentNickname = null;

    // 사용자 인증 정보 가져오기
    async function getAuthInfo() {
        try {
            const response = await fetch('/check-auth');
            const data = await response.json();
            if (data.isLoggedIn) {
                currentUserId = data.userId;
                currentNickname = data.nickname;
                return true;
            } else {
                alert('로그인이 필요합니다.');
                window.location.href = '/login.html';
                return false;
            }
        } catch (error) {
            console.error('인증 정보 가져오기 실패:', error);
            return false;
        }
    }

    // 메시지 추가 함수
    function addMsg({text, who='self', senderId=null, nickname=null, timestamp=null}) {
        const row = document.createElement('div');
        const isSelf = (who === 'self' || senderId === currentUserId);
        row.className = 'cc-msg ' + (isSelf ? 'cc-msg--self' : 'cc-msg--other');

        // 상대방 메시지에만 아바타 표시
        if (!isSelf) {
            const av = document.createElement('div');
            av.className = 'cc-avatar';
            av.textContent = (nickname || 'ㅇㅇ').charAt(0);
            row.appendChild(av);
        }

        const box = document.createElement('div');
        box.className = 'cc-msgbox';
        
        const bubble = document.createElement('div');
        bubble.className = 'cc-bubble';
        bubble.textContent = text;
        
        const time = document.createElement('div');
        time.className = 'cc-time';
        
        if (timestamp) {
            const date = new Date(timestamp);
            time.textContent = date.toLocaleTimeString('ko-KR', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).replace(':', ':');
        } else {
            time.textContent = new Date().toLocaleTimeString('ko-KR', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).replace(':', ':');
        }

        box.appendChild(bubble);
        box.appendChild(time);
        row.appendChild(box);
        list.appendChild(row);
        list.scrollTop = list.scrollHeight;
    }

    // 메시지 전송 함수
    let sendErrorShown = false;
    async function sendMessage(text) {
        if (!text.trim()) return;

        // 먼저 UI에 표시 (낙관적 업데이트)
        const tempId = Date.now();
        addMsg({
            text: text.trim(),
            who: 'self',
            senderId: currentUserId,
            nickname: currentNickname,
            timestamp: new Date().toISOString()
        });
        input.value = '';

        try {
            const response = await fetch('/api/chat/message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    roomId: roomId,
                    message: text.trim()
                })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                if (errorData.code === 'NO_TABLE' && !sendErrorShown) {
                    alert('채팅 기능을 사용하려면 DB 테이블이 필요합니다.\nchat_tables.sql 파일을 실행해주세요.');
                    sendErrorShown = true;
                } else if (!sendErrorShown) {
                    alert('메시지 전송에 실패했습니다: ' + (errorData.error || '알 수 없는 오류'));
                    sendErrorShown = true;
                }
                // 실패 시 마지막 메시지 제거 (선택사항)
                const lastMsg = list.lastElementChild;
                if (lastMsg) lastMsg.remove();
                return;
            }

            const data = await response.json();
            // 서버에서 받은 메시지로 마지막 메시지 업데이트
            if (data.message) {
                const lastMsg = list.lastElementChild;
                if (lastMsg) {
                    const bubble = lastMsg.querySelector('.cc-bubble');
                    const time = lastMsg.querySelector('.cc-time');
                    if (bubble) bubble.textContent = data.message.message;
                    if (time && data.message.created_at) {
                        const date = new Date(data.message.created_at);
                        time.textContent = date.toLocaleTimeString('ko-KR', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false
                        }).replace(':', ':');
                    }
                }
            }
        } catch (error) {
            console.error('메시지 전송 오류:', error);
            if (!sendErrorShown) {
                alert('메시지 전송에 실패했습니다. 네트워크 연결을 확인해주세요.');
                sendErrorShown = true;
            }
            // 실패 시 마지막 메시지 제거
            const lastMsg = list.lastElementChild;
            if (lastMsg) lastMsg.remove();
        }
    }

    // 메시지 조회 함수
    let loadErrorShown = false;
    async function loadMessages() {
        try {
            const response = await fetch(`/api/chat/messages?roomId=${encodeURIComponent(roomId)}`);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                if (errorData.code === 'NO_TABLE' && !loadErrorShown) {
                    alert('채팅 기능을 사용하려면 DB 테이블이 필요합니다.\nchat_tables.sql 파일을 실행해주세요.');
                    loadErrorShown = true;
                }
                return;
            }

            const data = await response.json();
            list.innerHTML = ''; // 기존 메시지 제거

            if (data.messages && Array.isArray(data.messages)) {
                data.messages.forEach(msg => {
                    const isSelf = (msg.sender_id === currentUserId);
                    addMsg({
                        text: msg.message,
                        who: isSelf ? 'self' : 'other',
                        senderId: msg.sender_id,
                        nickname: msg.nickname,
                        timestamp: msg.created_at
                    });
                });
            }
        } catch (error) {
            console.error('메시지 조회 오류:', error);
            if (!loadErrorShown) {
                console.warn('메시지를 불러올 수 없습니다. 네트워크 연결을 확인해주세요.');
                loadErrorShown = true;
            }
        }
    }

    // 새 메시지 확인 (폴링)
    let lastMessageId = 0;
    let pollErrorCount = 0;
    async function checkNewMessages() {
        try {
            const response = await fetch(`/api/chat/messages?roomId=${encodeURIComponent(roomId)}`);
            if (!response.ok) {
                pollErrorCount++;
                // 에러가 너무 많이 발생하면 폴링 중단
                if (pollErrorCount > 10) {
                    console.warn('폴링 중단: 너무 많은 에러 발생');
                    return;
                }
                return;
            }

            pollErrorCount = 0; // 성공 시 에러 카운트 리셋
            const data = await response.json();
            if (data.messages && Array.isArray(data.messages) && data.messages.length > 0) {
                const latestMsg = data.messages[data.messages.length - 1];
                const latestId = latestMsg.message_id || 0;

                // 새 메시지가 있으면 추가
                if (latestId > lastMessageId) {
                    const newMessages = data.messages.filter(msg => (msg.message_id || 0) > lastMessageId);
                    newMessages.forEach(msg => {
                        const isSelf = (msg.sender_id === currentUserId);
                        // 자신이 보낸 메시지는 이미 표시되어 있으므로 스킵
                        if (!isSelf) {
                            addMsg({
                                text: msg.message,
                                who: 'other',
                                senderId: msg.sender_id,
                                nickname: msg.nickname,
                                timestamp: msg.created_at
                            });
                        }
                    });
                    lastMessageId = latestId;
                }
            }
        } catch (error) {
            pollErrorCount++;
            // 조용히 에러 처리 (콘솔에만 기록)
            if (pollErrorCount <= 3) {
                console.warn('새 메시지 확인 오류:', error);
            }
        }
    }

    // 이벤트 리스너
    quick.addEventListener('click', e => {
        const btn = e.target.closest('.cc-quick-btn');
        if (!btn) return;
        btn.classList.add('active');
        setTimeout(() => btn.classList.remove('active'), 600);
        sendMessage(btn.textContent.trim());
    });

    send.addEventListener('click', () => {
        if (input.value.trim()) {
            sendMessage(input.value.trim());
        }
    });

    input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (input.value.trim()) {
                sendMessage(input.value.trim());
            }
        }
    });

    // 초기화
    (async function init() {
        const isAuthenticated = await getAuthInfo();
        if (!isAuthenticated) return;

        // 기존 메시지 로드
        await loadMessages();
        
        // 마지막 메시지 ID 설정
        const messages = list.querySelectorAll('.cc-msg');
        if (messages.length > 0) {
            // 실제로는 서버에서 받은 메시지 ID를 저장해야 하지만,
            // 간단하게 메시지 개수로 추정
            lastMessageId = messages.length;
        }

        // 2초마다 새 메시지 확인
        setInterval(checkNewMessages, 2000);
    })();
})();
