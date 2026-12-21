<?php
namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class ContactFormMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $name,
        public string $email,
        public string $emailSubject,
        public string $messageBody
    ) {}

    public function build()
    {
        return $this
            ->replyTo($this->email, $this->name)
            ->subject('JobPulse Contact: ' . $this->emailSubject)
            ->view('emails.contact-form');
    }
}
