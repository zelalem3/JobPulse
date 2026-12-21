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
        public string $subject,
        public string $messageBody
    ) {}

    public function build()
    {
        return $this
            ->replyTo($this->email, $this->name)
            ->subject('JobPulse Contact: ' . $this->subject)
            ->view('emails.contact-form');
    }
}