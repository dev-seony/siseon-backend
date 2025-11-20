// --- 1. 필수 모듈 로드 ---
const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const path = require('path');
const session = require('express-session');

// --- 2. Express 앱 인스턴스 선언 ---
const app = express();
const port = 3000;

// ---------------------------------------------------------------------
// --- 3. DB 연결 풀 설정 (***필수***) ---
const pool = mysql.createPool({
    host: 'localhost',
    user: 'spring4',
    password: '0110',
    database: 'spring4fs',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ---------------------------------------------------------------------
// --- 4. 미들웨어 설정 (***필수***) ---

// 4.1. URL-encoded 폼 데이터 처리 (req.body를 사용할 수 있게 함)
app.use(bodyParser.urlencoded({ extended: false }));
// 4.1.1. JSON 데이터 처리 (채팅 API용)
app.use(bodyParser.json());

// 4.2. 세션 미들웨어 설정
// 주의: secret 값은 반드시 길고 복잡한 문자열로 변경해야 합니다!
app.use(session({
    // 💡 개선: 환경 변수 사용을 권장하는 긴 문자열로 변경
    secret: 'a_very_long_and_complex_secret_key_for_siseon_app',
    resave: false,
    saveUninitialized: false, // 🌟 개선: 불필요한 빈 세션 저장을 방지
    cookie: {
        maxAge: 1000 * 60 * 60 * 24, // 24시간
        httpOnly: true, // 🌟 보안 강화: 클라이언트 JS에서 쿠키 접근 방지
        secure: false // HTTPS 환경이 아닐 경우 false 유지
    }
}));

// 4.3. 정적 파일 서빙 설정 (CSS, JS, IMG 등의 파일이 로드되도록 처리)
// 💡 '/check-auth' 404 오류 방지를 위해, 정적 파일 라우트가 다른 라우트 정의보다 위에 있어도 문제없지만,
//    코드 흐름상 POST 요청 처리 전에 위치하는 것이 좋습니다.
app.use(express.static(path.join(__dirname)));

// ---------------------------------------------------------------------
// --- 5. HTML 파일 서빙 라우트 (GET 요청) ---

// 홈 페이지 (라우트가 없으면 정적 파일 home.html이 서빙되지만, 명시적으로 추가)
app.get('/home.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'home.html'));
});

app.get('/signup', (req, res) => {
    res.sendFile(path.join(__dirname, 'signup.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'login.html'));
});


// ---------------------------------------------------------------------
// --- 6. 중복 확인 라우트 (GET 요청) ---

app.get('/check-id', async (req, res) => {
    // ... 기존 로직 유지
    const { user_id } = req.query;
    if (!user_id) return res.status(400).json({ isAvailable: false, message: '아이디를 입력해주세요.' });

    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.execute(
            'SELECT user_id FROM user WHERE user_id = ?',
            [user_id]
        );
        connection.release();

        rows.length > 0
            ? res.json({ isAvailable: false, message: '이미 사용 중인 아이디입니다.' })
            : res.json({ isAvailable: true, message: '사용 가능한 아이디입니다.' });
    } catch (error) {
        console.error('아이디 중복 확인 오류:', error);
        res.status(500).json({ isAvailable: false, message: '서버 오류가 발생했습니다.' });
    }
});

app.get('/check-nickname', async (req, res) => {
    // ... 기존 로직 유지
    const { nickname } = req.query;
    if (!nickname) return res.status(400).json({ isAvailable: false, message: '별명을 입력해주세요.' });

    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.execute(
            'SELECT nickname FROM user WHERE nickname = ?',
            [nickname]
        );
        connection.release();

        rows.length > 0
            ? res.json({ isAvailable: false, message: '이미 사용 중인 별명입니다.' })
            : res.json({ isAvailable: true, message: '사용 가능한 별명입니다.' });
    } catch (error) {
        console.error('별명 중복 확인 오류:', error);
        res.status(500).json({ isAvailable: false, message: '서버 오류가 발생했습니다.' });
    }
});

// ---------------------------------------------------------------------
// --- 7. 회원가입 처리 라우트 (POST 요청) ---
app.post('/signup', async (req, res) => {
    // ... 기존 로직 유지
    const { user_id, nickname, password, password_confirm } = req.body;

    if (password !== password_confirm) {
        return res.status(400).send('비밀번호가 일치하지 않습니다.');
    }

    try {
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const connection = await pool.getConnection();
        const [result] = await connection.execute(
            'INSERT INTO user (user_id, nickname, password) VALUES (?, ?, ?)',
            [user_id, nickname, hashedPassword]
        );
        connection.release();

        if (result.affectedRows === 1) {
            res.redirect('/login');
        } else {
            res.status(500).send('회원가입 중 오류가 발생했습니다.');
        }

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).send('이미 사용 중인 아이디 또는 별명입니다. 중복확인을 해주세요.');
        }
        console.error('회원가입 오류:', error);
        res.status(500).send('서버 오류가 발생했습니다.');
    }
});

// ---------------------------------------------------------------------
// --- 8. 로그인 처리 라우트 (POST 요청) ---
app.post('/login', async (req, res) => {
    // ... 기존 로직 유지
    const { id, password } = req.body;

    try {
        const connection = await pool.getConnection();
        const [rows] = await connection.execute('SELECT * FROM user WHERE user_id = ?', [id]);
        connection.release();

        if (rows.length === 0) {
            return res.status(401).send('아이디 또는 비밀번호가 올바르지 않습니다.');
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (isMatch) {
            // 로그인 성공 시 세션에 정보 저장
            req.session.isLoggedIn = true;
            req.session.userId = user.user_id;
            req.session.nickname = user.nickname;

            res.redirect('/home.html');
        } else {
            res.status(401).send('아이디 또는 비밀번호가 올바르지 않습니다.');
        }

    } catch (error) {
        console.error('로그인 오류:', error);
        res.status(500).send('서버 오류가 발생했습니다.');
    }
});

// ---------------------------------------------------------------------
// --- 9. 인증 상태 확인 및 로그아웃 라우트 (JS/home.js가 사용) ---

// 인증 상태 확인 라우트 (GET 요청)
app.get('/check-auth', (req, res) => {
    if (req.session.isLoggedIn) {
        res.json({
            isLoggedIn: true,
            userId: req.session.userId,
            nickname: req.session.nickname
        });
    } else {
        res.json({
            isLoggedIn: false
        });
    }
});

// 로그아웃 라우트 (POST 요청)
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            console.error('로그아웃 중 에러:', err);
            return res.status(500).send('로그아웃 실패');
        }
        // 세션 파괴 성공 후 응답
        res.send('로그아웃 성공');
    });
});

// ---------------------------------------------------------------------
// --- 10. 채팅 관련 라우트 ---

// 채팅방 생성 또는 조회
app.get('/api/chat/room', async (req, res) => {
    const { roomId } = req.query;
    if (!roomId) {
        return res.status(400).json({ error: 'roomId가 필요합니다.' });
    }

    try {
        const connection = await pool.getConnection();
        
        // 채팅방이 존재하는지 확인
        let [rooms] = await connection.execute(
            'SELECT * FROM chat_room WHERE room_id = ?',
            [roomId]
        );

        // 채팅방이 없으면 생성
        if (rooms.length === 0) {
            await connection.execute(
                'INSERT INTO chat_room (room_id, created_at) VALUES (?, NOW())',
                [roomId]
            );
            [rooms] = await connection.execute(
                'SELECT * FROM chat_room WHERE room_id = ?',
                [roomId]
            );
        }

        connection.release();
        res.json({ room: rooms[0] });
    } catch (error) {
        console.error('채팅방 조회 오류:', error);
        res.status(500).json({ error: '서버 오류가 발생했습니다.' });
    }
});

// 메시지 조회
app.get('/api/chat/messages', async (req, res) => {
    const { roomId } = req.query;
    if (!roomId) {
        return res.status(400).json({ error: 'roomId가 필요합니다.' });
    }

    try {
        const connection = await pool.getConnection();
        const [messages] = await connection.execute(
            `SELECT m.*, u.nickname 
             FROM chat_message m 
             LEFT JOIN user u ON m.sender_id COLLATE utf8mb4_unicode_ci = u.user_id COLLATE utf8mb4_unicode_ci
             WHERE m.room_id = ? 
             ORDER BY m.created_at ASC`,
            [roomId]
        );
        connection.release();
        res.json({ messages: messages || [] });
    } catch (error) {
        console.error('메시지 조회 오류:', error);
        // 테이블이 없는 경우 빈 배열 반환
        if (error.code === 'ER_NO_SUCH_TABLE') {
            console.warn('채팅 테이블이 없습니다. chat_tables.sql을 실행해주세요.');
            return res.json({ messages: [] });
        }
        res.status(500).json({ error: '서버 오류가 발생했습니다.', details: error.message });
    }
});

// 메시지 전송
app.post('/api/chat/message', async (req, res) => {
    if (!req.session.isLoggedIn) {
        return res.status(401).json({ error: '로그인이 필요합니다.' });
    }

    const { roomId, message } = req.body;
    const senderId = req.session.userId;

    if (!roomId || !message || !message.trim()) {
        return res.status(400).json({ error: 'roomId와 message가 필요합니다.' });
    }

    try {
        const connection = await pool.getConnection();
        
        // 채팅방이 없으면 생성
        let [rooms] = await connection.execute(
            'SELECT * FROM chat_room WHERE room_id = ?',
            [roomId]
        );
        if (rooms.length === 0) {
            await connection.execute(
                'INSERT INTO chat_room (room_id, created_at) VALUES (?, NOW())',
                [roomId]
            );
        }

        // 메시지 저장
        const [result] = await connection.execute(
            `INSERT INTO chat_message (room_id, sender_id, message, created_at) 
             VALUES (?, ?, ?, NOW())`,
            [roomId, senderId, message.trim()]
        );

        // 저장된 메시지 조회 (닉네임 포함)
        const [messages] = await connection.execute(
            `SELECT m.*, u.nickname 
             FROM chat_message m 
             LEFT JOIN user u ON m.sender_id COLLATE utf8mb4_unicode_ci = u.user_id COLLATE utf8mb4_unicode_ci
             WHERE m.message_id = ?`,
            [result.insertId]
        );

        connection.release();
        res.json({ message: messages[0] });
    } catch (error) {
        console.error('메시지 전송 오류:', error);
        // 테이블이 없는 경우 명확한 에러 메시지
        if (error.code === 'ER_NO_SUCH_TABLE') {
            return res.status(500).json({ 
                error: '채팅 테이블이 없습니다. chat_tables.sql을 실행해주세요.',
                code: 'NO_TABLE'
            });
        }
        res.status(500).json({ error: '서버 오류가 발생했습니다.', details: error.message });
    }
});

// ---------------------------------------------------------------------
// --- 10. 404 오류 처리 (🌟 오류 방지 개선) ---
// 정의된 라우트가 없을 때 404 응답을 반환
app.use((req, res) => {
    res.status(404).send('Not Found');
});

// ---------------------------------------------------------------------
// --- 11. 서버 시작 ---
app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
    console.log(`Open in browser: http://localhost:${port}/home.html`);
});