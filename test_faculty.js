
async function testCreateFaculty() {
  const payload = {
    name: "Test Faculty Member",
    email: "testfaculty" + Math.floor(Math.random() * 1000000) + "@example.com",
    username: "faculty" + Math.floor(Math.random() * 1000000),
    password: "Password123!",
    role: "faculty",
    department: "ICT"
  };

  console.log('--- Testing Faculty Creation ---');
  try {
    const response = await fetch('http://localhost:4000/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Role': 'admin'
      },
      body: JSON.stringify(payload)
    });

    const status = response.status;
    const body = await response.json();

    console.log(`Status: ${status}`);
    console.log('Response:', JSON.stringify(body, null, 2));
  } catch (err) {
    console.error('Error:', err.message);
  }
}

testCreateFaculty();
