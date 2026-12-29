import InfoPage from '../components/InfoPage'

// Keep this in step with the code: update it (and the date) when adding a
// third-party service, analytics, or anything new that is stored about people.
export default function Privacy() {
  return (
    <InfoPage title="Privacy and site notes" updated="December 29, 2026">
      <p>
        This is a non-commercial travel guide that one family runs for its own
        use. It has no ads, analytics or tracking, and we don’t sell anyone’s
        information. We ask search engines not to list the site, but anyone with the
        link can open it, so please post with that in mind.
      </p>

      <h2>What is public</h2>
      <p>
        Anyone on the internet can see the places, reviews, ratings, comments
        and photos posted here, along with the display name, profile picture and
        date on each. The name and picture on your profile are public even if
        you haven’t posted.
        They can also see finished trips: the title, dates, names of the people
        who went, notes and what the group did each day.
      </p>
      <p>
        A trip that is still being planned can only be opened by the people on
        it. It becomes public when its organizer finishes it, and the organizer
        can make it private again. Reviews written from a trip are public as
        soon as they are posted.
      </p>
      <ul>
        <li>
          Photos often carry hidden details, such as where and when they were
          taken. The site removes those when you add a photo, but anything you
          can see in the picture stays.
        </li>
        <li>
          Please ask before posting photos of other people, and check with a
          parent before posting photos of children.
        </li>
      </ul>

      <h2>What we store</h2>
      <ul>
        <li>
          <strong>If you create an account:</strong> your email address, display
          name and a scrambled (hashed) password. Your email is used for your
          account and isn’t shown on the site. If you ask to reset your password, an
          email service (Gmail) delivers the link to you. If you set a profile picture, we
          store that photo or icon too.
        </li>
        <li>
          <strong>If you post:</strong> what you write, the photos you add,
          the map pin you choose and which account posted it.
        </li>
        <li>
          <strong>If you plan or join a trip:</strong> the trip’s dates, places
          and notes, the names of the people on it, which accounts have joined,
          and which ideas you like, dislike or are going to. Only people on the trip
          can see who is going and who disliked something. The organizer can add someone’s name without
          them having an account.
        </li>
        <li>
          <strong>If you add a reservation to a trip:</strong> its date, party
          size, booking link and confirmation code, which only people on that trip
          can see, even once it is finished. The restaurant and time are part of the
          trip. The confirmation you paste is read on your device and isn’t saved.
        </li>
        <li>
          <strong>If you save places to “Want to go”:</strong> which places are on
          your list. Only you can see it.
        </li>
        <li>
          <strong>If you send feedback:</strong> your message, the page you were
          on and your name if you give it. Anyone with an account here can read
          feedback, so leave out anything private.
        </li>
      </ul>
      <p>
        “Use my current location” only runs when you tap it and your browser
        asks you first. Your position sets the pin, and is saved only if you
        save the place.
      </p>
      <p>
        “Near me” and the quick buttons, such as Coffee, also ask your browser where
        you are, to list the closest places first. That is worked out on your device,
        and your position isn’t sent to us or saved.
      </p>

      <h2>Cookies</h2>
      <p>
        This site doesn’t set cookies of its own. If you log in, it keeps a
        login token in your browser’s local storage so you stay signed in, and
        removes it when you log out. That token is needed for logging in to
        work and isn’t used to track you, so there is no cookie banner. The
        services below may use their own technical cookies, for example to block
        abuse.
      </p>

      <h2>Services this site relies on</h2>
      <p>
        Your browser contacts these services directly, so each one receives your
        IP address and basic browser details:
      </p>
      <ul>
        <li>
          <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            GitHub Pages
          </a>{' '}
          hosts the site and logs visitors’ IP addresses for security.
        </li>
        <li>
          <a href="https://supabase.com/privacy">Supabase</a> stores accounts,
          posts, photos and feedback.
        </li>
        <li>
          <a href="https://osmfoundation.org/wiki/Privacy_Policy">
            OpenStreetMap
          </a>{' '}
          supplies the map images, so it can tell which area you are viewing. If
          you add a place from a Google link or our suggestions, or use an address you typed, it
          also receives that name and address to look up the details.
        </li>
        <li>
          <a href="https://www.komoot.com/privacy">Photon, by komoot</a>,
          receives what you type into the search when adding a place, or when
          adding something to a trip.
        </li>
      </ul>
      <p>
        When you paste a short Google link, our database opens it for you. Google
        sees the link, but not your IP address.
      </p>
      <p>
        Links to Google Maps and other websites take you to services with their
        own privacy policies.
      </p>

      <h2>Changing or deleting your information</h2>
      <p>
        While logged in, you can edit or delete your own reviews and delete your
        own comments. On your profile you can change your name and picture;
        replacing or removing a profile photo deletes the old file. The person who runs the site can also edit or remove
        anything posted here.
        Deleting a review doesn’t yet delete its photo files, and deleting an
        account doesn’t remove its posts or trips. To have either removed, or to see,
        correct or delete your account information, send a request with the
        Feedback button at the bottom of any page.
      </p>

      <h2>Children</h2>
      <p>
        This site isn’t aimed at children. Please don’t create an account for
        anyone under 13. Adults can list a child on a trip by name, and a
        nickname is best because finished trips are public. If a child has signed up, tell us and we’ll remove the
        account.
      </p>

      <h2>About what you read here</h2>
      <p>
        Reviews are personal opinions, and places change. Check opening hours,
        prices, and beach, trail and weather conditions yourself before you go.
      </p>
      <p>
        Only post writing and photos that are yours or that you have permission
        to use. If something here is yours or shows you and you want it taken
        down, tell us which page it is on with the Feedback button.
      </p>

      <h2>Changes to this page</h2>
      <p>
        When our practices change, we’ll update this page and the date at the
        top.
      </p>
    </InfoPage>
  )
}
