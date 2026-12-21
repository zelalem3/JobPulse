
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>New Contact Message</title>
</head>
<body style="font-family: sans-serif; line-height: 1.6; color: #333;">
    <h2>New message from JobPulse Contact Form</h2>

    <p><strong>Name:</strong> {{ $name }}</p>
    <p><strong>Email:</strong> {{ $email }}</p>
    <p><strong>Subject:</strong> {{ $emailSubject }}</p>

    <hr>

    <p><strong>Message:</strong></p>
    <p style="white-space: pre-wrap;">{{ $messageBody }}</p>
</body>
</html>
