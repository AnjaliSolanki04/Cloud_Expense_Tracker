/**
 * Merchant-name -> category/payment-method guessing.
 *
 * Shared by the bank-statement importer (which reads narrations) and the
 * receipt scanner (which reads OCR'd shop names), so a merchant is
 * classified identically no matter how it entered the system. Adding a
 * keyword here improves both features at once.
 */

const CATEGORY_KEYWORDS = [
  ['Food & Dining', ['swiggy', 'zomato', 'dominos', 'mcdonald', 'kfc', 'pizza', 'restaurant', 'cafe', 'eatery', 'dunkin', 'starbucks', 'barbeque', 'biryani', 'burger', 'bakery', 'foods', 'kitchen', 'dhaba', 'chai']],
  ['Groceries', ['bigbasket', 'blinkit', 'zepto', 'grofers', 'dmart', 'd-mart', 'reliance fresh', 'more supermarket', 'grocery', 'kirana', 'instamart', 'supermarket', 'provision', 'mart']],
  ['Transportation', ['uber', 'ola', 'rapido', 'irctc', 'redbus', 'metro', 'petrol', 'fuel', 'hpcl', 'iocl', 'bpcl', 'fastag', 'parking', 'cab', 'filling station', 'toll']],
  ['Shopping', ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'snapdeal', 'croma', 'decathlon', 'ikea', 'mall', 'lifestyle', 'westside', 'pantaloons', 'trends']],
  ['Subscriptions', ['netflix', 'spotify', 'hotstar', 'prime video', 'youtube', 'apple.com', 'google one', 'icloud', 'subscription', 'membership', 'zee5', 'sonyliv']],
  ['Utilities', ['electricity', 'water bill', 'gas bill', 'broadband', 'jio', 'airtel', 'vodafone', 'bsnl', 'tata power', 'recharge', 'dth', 'wifi', 'adani electricity', 'torrent power']],
  ['Entertainment', ['bookmyshow', 'pvr', 'inox', 'cinema', 'movie', 'gaming', 'steam', 'playstation', 'multiplex']],
  ['Healthcare', ['pharmacy', 'pharmeasy', '1mg', 'netmeds', 'apollo', 'hospital', 'clinic', 'diagnostic', 'medical', 'medplus', 'chemist', 'lab', 'wellness']],
  ['Travel', ['makemytrip', 'goibibo', 'yatra', 'cleartrip', 'oyo', 'airbnb', 'indigo', 'air india', 'spicejet', 'vistara', 'hotel', 'booking.com', 'ixigo', 'resort']],
  ['Education', ['udemy', 'coursera', 'byjus', 'unacademy', 'upgrad', 'school', 'college', 'tuition', 'course', 'exam fee', 'academy', 'institute', 'stationery', 'book store']],
  ['Housing & Rent', ['rent', 'nobroker', 'maintenance', 'society', 'housing', 'landlord']],
  ['Business', ['godaddy', 'aws', 'azure', 'digitalocean', 'domain', 'hosting', 'linkedin', 'office supplies']],
];

const PAYMENT_KEYWORDS = [
  ['UPI', ['upi', 'gpay', 'google pay', 'phonepe', 'paytm', 'bhim', '@ok', '@ybl', '@ibl', '@axl', 'vpa', 'scan & pay']],
  ['Cash', ['atm', 'atw', 'cash wdl', 'cash withdrawal', 'self cheque', 'cash tendered', 'cash paid']],
  ['Net Banking', ['neft', 'imps', 'rtgs', 'netbanking', 'internet banking', 'inb ']],
  ['Credit Card', ['credit card', 'cc payment', 'crcard', 'visa credit', 'master credit']],
  ['Debit Card', ['pos ', 'pos/', 'debit card', 'ecom', 'vps ', 'card txn']],
  ['Wallet', ['wallet', 'paytm wallet', 'amazon pay bal', 'mobikwik']],
];

/** Returns the first label whose keywords appear in `text`, else `fallback`. */
function matchKeywords(text, table, fallback) {
  const haystack = String(text || '').toLowerCase();
  for (const [label, keywords] of table) {
    if (keywords.some((kw) => haystack.includes(kw))) return label;
  }
  return fallback;
}

const guessCategory = (text) => matchKeywords(text, CATEGORY_KEYWORDS, 'Other');
const guessPaymentMethod = (text, fallback = 'Other') =>
  matchKeywords(text, PAYMENT_KEYWORDS, fallback);

module.exports = {
  CATEGORY_KEYWORDS,
  PAYMENT_KEYWORDS,
  matchKeywords,
  guessCategory,
  guessPaymentMethod,
};
