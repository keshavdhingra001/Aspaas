/**
 * Seed demo data with randomized names, phones, service types, and locations.
 *
 *   node seed.mjs <API_BASE_URL> [lat] [lng] [count]
 *
 * Example:
 *   node seed.mjs https://pncrrvr7d3.execute-api.ap-south-1.amazonaws.com 29.9457 76.8161 25
 */
const [, , base, latArg, lngArg, countArg] = process.argv;

if (!base) {
  console.error("Usage: node seed.mjs <API_BASE_URL> [lat] [lng] [count]");
  process.exit(1);
}

const centre = { lat: Number(latArg ?? 29.9457), lng: Number(lngArg ?? 76.8161) };
const totalCount = Number(countArg ?? 25);

const firstNames = [
  "Aarav", "Ananya", "Ramesh", "Anjali", "Farhan", "Preeti", "Vikram", "Sunita",
  "Rohit", "Kavya", "Deepak", "Meera", "Amit", "Pooja", "Siddharth", "Neha",
  "Pankaj", "Ritu", "Sanjay", "Sneha", "Karan", "Priya", "Manish", "Divya",
  "Rajesh", "Swati", "Alok", "Simran", "Tarun", "Nisha", "Varun", "Isha"
];

const lastNames = [
  "Sharma", "Kumar", "Thakur", "Ahmed", "Malhotra", "Devi", "Bansal", "Nair",
  "Yadav", "Joshi", "Gupta", "Verma", "Singh", "Patel", "Reddy", "Mehta",
  "Chawla", "Agarwal", "Rao", "Mishra", "Pandey", "Saxena", "Deshmukh", "Bhatia"
];

const establishments = [
  "Hostel H-4 Mess", "Sector 7 PG", "Green Park Canteen", "Block B Faculty Qtrs",
  "NIT Staff Club", "Tech Park Office 2", "Student Co-op Store", "Library Annexe"
];

const serviceTypes = ["scrap", "plumber", "electrician", "carpenter", "water", "cleaning"];
const durations = ["4h", "4h", "4h", "1w", "1m"];

const randomChoice = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomPhone = () => "9" + Math.floor(100000000 + Math.random() * 899999999);
const jitter = () => (Math.random() - 0.5) * 0.10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getRandomName() {
  if (Math.random() < 0.15) {
    return randomChoice(establishments);
  }
  return `${randomChoice(firstNames)} ${randomChoice(lastNames)}`;
}

console.log(`Generating ${totalCount} seed requests around (${centre.lat}, ${centre.lng})...\n`);

const results = [];

for (let i = 0; i < totalCount; i++) {
  const item = {
    customerName: getRandomName(),
    phone: randomPhone(),
    serviceType: randomChoice(serviceTypes),
    lat: Number((centre.lat + jitter()).toFixed(6)),
    lng: Number((centre.lng + jitter()).toFixed(6)),
    duration: randomChoice(durations),
  };

  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    });
    const body = await res.json();
    const result = { ...item, ok: res.ok, id: body.requestId, error: body.error };
    results.push(result);

    const statusStr = result.ok ? "  OK  " : " FAIL ";
    console.log(`${statusStr} [${result.serviceType.padEnd(11)}] ${result.customerName.padEnd(22)} (${result.phone}) -> ${result.id ?? result.error}`);
  } catch (err) {
    console.log(` FAIL  [${item.serviceType.padEnd(11)}] ${item.customerName.padEnd(22)} (${item.phone}) -> ${err.message}`);
  }

  await sleep(100);
}

const successCount = results.filter((r) => r.ok).length;
console.log(`\nSuccess: ${successCount}/${totalCount} requests created successfully!`);
